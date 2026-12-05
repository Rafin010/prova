# Prova - AI Coding Task Factory

Prova has two faces that share one verified task library and one sandbox.

- **Teacher face** (`/teacher`, role TEACHER) - generates original coding
  problems, writes reference solutions, produces tests whose expected outputs
  are computed by execution (never written by the model), and runs a 7-stage
  validation pipeline until a task is provably Verified.
- **Student face** (`/student`, role STUDENT) - solves Verified tasks with
  real code and benchmarks solvers against them blind: a solver receives only
  the problem statement, constraints, examples and starter signature, and the
  sandbox scores its code against the hidden tests. Every score comes from a
  real execution, never an estimate.

Roles are chosen at signup with a role card (or deep links
`/signup?role=teacher` and `/signup?role=student`), enforced server-side on
every API route (students get 403 on teacher endpoints and vice versa), and
each face has its own navigation and pages. A student never sees a reference
solution, hidden tests or expected outputs; a teacher cannot submit student
attempts.

Built for the Innodata AI Hackathon 2026, Challenge 01 - Coding Task Factory.

## Quick start

Requirements: Node.js 20+, npm, and a Python 3 interpreter (`python3` on
Linux/macOS; `python` works on Windows - the runner auto-detects).

```bash
# from the repository root
npm install
npm --prefix server install
npm --prefix client install

cp .env.example .env        # then fill in the values you need (see table below)

npm run build               # compiles server (tsc) and client (vite)
npm start                   # whole product on one port, default 8080
```

Open http://localhost:8080 - landing page, auth, app and API all served by the
one Express process. In development use `npm run dev` instead (API on :8080,
Vite dev server on :5173 with an /api proxy).

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | no | HTTP port, default 8080 |
| `NODE_ENV` | no | `production` enables static client serving, CSP headers, secure cookies, CORS off |
| `OPENROUTER_API_KEY` | one of the two | Primary LLM provider (generation + LLM solvers) |
| `GEMINI_API_KEY` | one of the two | Fallback LLM provider |
| `LLM_PRIMARY_MODEL` | no | Default `qwen/qwen3-coder:free` |
| `LLM_FALLBACK_MODEL` | no | Default `gemini-2.0-flash` |
| `JWT_SECRET` | yes in production | Session signing key; server exits without it in production. Dev generates an ephemeral key |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | no | Password-reset email. Without SMTP the forgot endpoint says so honestly; dev logs the reset link to the console |
| `DEMO_EMAIL` / `DEMO_PASSWORD` | no | Creates the demo account at first boot and enables the demo sign-in buttons. Change them for public deployments |
| `DEMO_STUDENT_EMAIL` / `DEMO_STUDENT_PASSWORD` | no | Creates a second demo account with the STUDENT role and enables the student demo button |
| `CLIENT_ORIGIN` | no | Allowed CORS origin in development, default `http://localhost:5173` |
| `VITE_REPO_URL` | no | GitHub link in the landing footer (client build-time) |

Without any LLM key the app still works fully over the 12-task seed library;
generation returns a clear error naming the missing key.

## Demo credentials

Set `DEMO_EMAIL` and `DEMO_PASSWORD` in `.env` before first boot (for example
`demo@prova.dev` / `demo1234`) for the demo TEACHER account, and
`DEMO_STUDENT_EMAIL` / `DEMO_STUDENT_PASSWORD` (for example
`student@prova.dev` / `student1234`) for the demo STUDENT account. The
landing page's demo button and the sign-in page's two "Use demo account"
buttons (one per role) sign in with one click. Change these values for any
deployment reachable by others.

## The validation pipeline (how generation works)

Every generated task passes through seven stages:

1. **Generate problem** - topic, difficulty and language in; the LLM writes an
   original problem: statement, formats, constraints, examples. Strict JSON,
   schema-validated.
2. **Generate solution** - the LLM writes a reference Python program
   (stdin -> stdout).
3. **Generate tests** - the LLM proposes 10 test *inputs* only.
4. **Execute and compute outputs** - expected outputs are computed by running
   the reference solution in the sandbox. The LLM proposes, execution disposes.
5. **Determinism check** - every input runs twice; disagreement rejects the
   task. Up to 2 repair loops send the LLM the failing test input, the
   expected output, the actual output/error and the current solution code.
6. **Anti-triviality gate** - a deliberately naive solution must fail at least
   one test; plus a duplicate check (token-Jaccard >= 0.85 against Verified
   tasks rejects).
7. **Package and export** - survivors are stored as a `TaskPackage` with the
   full validation report and provenance (model, pipeline version, timestamp).

Statuses: **Verified**, **Failed**, **Duplicate** (plus **Generating** while a
run is in flight).

## How evaluation works (blind solvers)

- Solvers: **LLM solvers** (provider + model label; keys stay server-side),
  the built-in offline **Naive solver**, and **Human (manual)** attempts from
  the Monaco editor on a task page.
- Anti-leak: solver-facing code gets the task only through
  `strippedTaskView()`, which carries no reference solution and no test
  records. `scripts/smoke.mjs` asserts this over the wire.
- A run executes one task at a time, polling-friendly (GET status every 1s,
  never rate-limited to a freeze), cancellable after the current task.
  Score = testsPassed/testsTotal * 100; a task counts as passed only at 100%.
- Benchmarks aggregates: per solver pass@1, mean score, mean duration and
  per-topic means, all computed from stored results.

## Project structure

```
client/   React 18 + Vite + TypeScript + Tailwind + Framer Motion + Lucide
server/   Express + TypeScript (tsx dev, tsc build)
  src/pipeline/    orchestrator + stage modules (problem/solution/tests/naive/validator/qualityGates)
  src/llm/         provider adapter (OpenRouter primary, Gemini fallback) + prompts
  src/sandbox/     python child-process runner with timeout and output caps
  src/store/       JSON stores (atomic writes, write lock) + versioned seed library
  src/auth/        JWT cookie sessions, bcrypt hashing, auth middleware
  src/evaluate/    solver view (anti-leak), solver codegen, evaluation engine
  src/routes/      auth, tasks, generate, evaluate, evals, solvers, benchmarks, stats
scripts/smoke.mjs   end-to-end smoke test against a running server
```

Storage is JSON behind repository modules with atomic writes (temp file +
rename); a corrupt store file is backed up to `.bak` and re-seeded rather than
crashing. Swap it for a database later without touching business logic. The
seed library (`server/src/seed/tasks.seed.json`, 12 Verified tasks) loads into
the runtime store on first boot; runtime files under `data/` are gitignored.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API + Vite dev server with hot reload |
| `npm run build` | Compile server (tsc) and build client (vite) |
| `npm start` | Serve the full product (client + API) on one port |
| `npm run selfcheck` | Exercise the sandbox runner, validation, determinism, similarity |
| `node scripts/smoke.mjs` | End-to-end smoke test against a running server (`SMOKE_BASE_URL` to override the URL) |

## Production notes

- One port: `npm run build && npm start` serves the built client with an SPA
  fallback plus the API. Behind a reverse proxy, forward everything to this
  port (no separate static host needed).
- Security: CSP (Monaco blob workers and Google Fonts allowed), nosniff,
  DENY framing, no-referrer, 1MB JSON body limit, Zod validation on all
  bodies, bcrypt (cost 12) password hashing, httpOnly same-site JWT cookies,
  rate limits (strict on POST creates, generous on polling), consistent
  `{ error }` responses without stack traces.
- The sandbox runs Python child processes with a hard timeout, output caps, a
  fresh temp dir per run and no network; add container isolation on top for
  hostile environments.

## Honest limitations

- The sandbox and seed library are Python-first; other languages are not
  executed.
- Free-tier LLM endpoints are rate-limited, so large generation batches can
  take minutes and occasionally fall back between providers.
- The JSON store suits single-instance deployments; multi-instance or
  high-concurrency use needs a database.
- Password-reset email requires SMTP configuration; without it the reset flow
  is honest about being unavailable rather than pretending to send mail.
