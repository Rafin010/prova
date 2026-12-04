// G.7 - Prova smoke test. Plain Node (no deps). Run against a live server:
//   node scripts/smoke.mjs                 (assumes http://localhost:8080)
//   SMOKE_BASE_URL=http://host:port node scripts/smoke.mjs
// Prints PASS/FAIL per step and exits non-zero on any failure.
// Steps: health, public stats, demo sign-in (skipped if demo not configured),
// anti-leak guard (solver view carries no solution/tests), a real Naive
// solver evaluation run completing with an honest score below 100, sign out.

const BASE = (process.env.SMOKE_BASE_URL || "http://localhost:8080").replace(/\/$/, "");
let cookie = "";
let failed = false;

function pass(name) {
  console.log(`PASS ${name}`);
}
function fail(name, detail) {
  failed = true;
  console.log(`FAIL ${name}${detail ? ` - ${detail}` : ""}`);
}

async function req(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  for (const c of res.headers.getSetCookie()) {
    const pair = c.split(";")[0];
    if (!cookie.includes(pair.split("=")[0] + "=")) cookie = cookie ? cookie + "; " + pair : pair;
    else cookie = cookie.replace(new RegExp(pair.split("=")[0] + "=[^;]*"), pair);
  }
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON */
  }
  return { status: res.status, json, text };
}

async function main() {
  // 1. health
  const health = await req("GET", "/api/health");
  if (health.status === 200 && health.json && health.json.ok === true) pass("health ok");
  else fail("health ok", `status=${health.status} body=${health.text.slice(0, 120)}`);

  // 2. public stats returns numbers
  const stats = await req("GET", "/api/stats/public");
  const numeric =
    stats.status === 200 &&
    stats.json &&
    Number.isFinite(stats.json.verified_tasks) &&
    Number.isFinite(stats.json.topics) &&
    Number.isFinite(stats.json.benchmark_runs);
  if (numeric) pass("public stats returns numbers");
  else fail("public stats returns numbers", `status=${stats.status} body=${stats.text.slice(0, 120)}`);

  // 3. demo sign-in (skipped with a warning when the demo env pair is unset)
  const probe = await req("GET", "/api/auth/demo-probe");
  if (probe.json && probe.json.enabled) {
    const demo = await req("POST", "/api/auth/demo");
    if (demo.status === 200 && demo.json && demo.json.user) pass("demo sign-in");
    else fail("demo sign-in", `status=${demo.status} body=${demo.text.slice(0, 120)}`);
  } else {
    console.log("WARN demo sign-in skipped - demo account not configured on this deployment");
  }

  // 4. anti-leak guard: the solver view of a task must not carry solution or tests
  let list = await req("GET", "/api/tasks");
  const items = list.json && Array.isArray(list.json.items) ? list.json.items : null;
  if (list.status !== 200 || !items) {
    fail("anti-leak guard", `cannot list tasks (status=${list.status})`);
  } else {
    const tasks = items;
    if (tasks.length === 0) {
      fail("anti-leak guard", "task library is empty");
    } else {
      const taskId = tasks[0].id;
      const view = await req("GET", `/api/evals/solver-view/${taskId}`);
      const allowed = new Set([
        "id", "title", "topic", "difficulty", "language", "statement",
        "input_format", "output_format", "constraints", "examples",
      ]);
      const keysOk =
        view.status === 200 &&
        view.json &&
        Object.keys(view.json).every((k) => allowed.has(k));
      const body = view.text;
      const leaked =
        body.includes("reference_solution") ||
        /"tests"\s*:/.test(body) ||
        body.includes("expected_output");
      if (keysOk && !leaked) pass("anti-leak guard (no solution/tests keys in solver view)");
      else fail("anti-leak guard", `keys=${view.json ? Object.keys(view.json).join(",") : "none"} leaked=${leaked}`);
    }
  }

  // 5. naive benchmark run completes with score below 100
  list = await req("GET", "/api/tasks");
  const tasks = list.json && Array.isArray(list.json.items) ? list.json.items : [];
  const target = tasks.find((t) => t.validation?.status === "Verified" || t.validation === "Verified") || tasks[0];
  if (!target) {
    fail("naive benchmark run", "no task available to evaluate");
  } else {
    const created = await req("POST", "/api/evals", { solverId: "solver_naive", taskIds: [target.id] });
    const runId = created.json && created.json.id;
    if ((created.status === 200 || created.status === 202) && runId) {
      const deadline = Date.now() + 60_000;
      let run = null;
      while (Date.now() < deadline) {
        const poll = await req("GET", `/api/evals/${runId}`);
        run = poll.json;
        if (run && ["completed", "failed", "cancelled"].includes(run.status)) break;
        await new Promise((r) => setTimeout(r, 1000));
      }
      const results = (await req("GET", `/api/evals/${runId}`)).json;
      const firstResult = results && results.results && results.results[0];
      const score = firstResult && (firstResult.score ?? firstResult.testsPassed);
      if (run && run.status === "completed" && typeof score === "number" && score < 100) {
        pass(`naive benchmark run completed with score ${score} (< 100)`);
      } else {
        fail("naive benchmark run", `status=${run && run.status} score=${score}`);
      }
    } else {
      fail("naive benchmark run", `create status=${created.status} body=${created.text.slice(0, 120)}`);
    }
  }

  // 6. sign out
  const out = await req("POST", "/api/auth/signout");
  const me = await req("GET", "/api/auth/me");
  if (out.status === 200 && me.json && me.json.user === null) pass("sign out");
  else fail("sign out", `signout=${out.status} me=${me.text.slice(0, 120)}`);

  console.log(failed ? "SMOKE: FAIL" : "SMOKE: ALL PASS");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.log(`FAIL smoke crashed - ${e.message}`);
  process.exit(1);
});
