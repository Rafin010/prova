import { runPython } from "./sandbox/runner.js";
import { validateSolution, naiveFailsTests } from "./pipeline/validator.js";
import { jaccard, tokenize } from "./utils/similarity.js";

const CORRECT = `import sys
data = sys.stdin.read().split()
n = int(data[0])
arr = list(map(int, data[1:1+n]))
t = int(data[1+n])
print(sum(x for x in arr if x > t))
`;

const WRONG = `import sys
data = sys.stdin.read().split()
n = int(data[0])
arr = list(map(int, data[1:1+n]))
t = int(data[1+n])
print(sum(x for x in arr if x >= t))
`;

const NONDET = `import sys, random
data = sys.stdin.read().split()
print(random.randint(0, 100))
`;

const inputs = [
  { input: "6\n3 7 1 9 4 5\n5", edge_case: false },
  { input: "3\n2 2 2\n10", edge_case: true },
  { input: "4\n-5 -3 -1 -2\n-10", edge_case: true },
];

function norm(s: string) {
  return s.replace(/\r\n/g, "\n").replace(/\s+$/, "");
}

async function main() {
  let failures = 0;
  const check = (name: string, cond: boolean) => {
    console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
    if (!cond) failures++;
  };

  console.log("== sandbox runner ==");
  const ok = await runPython(CORRECT, inputs[0].input);
  check("correct solution runs and exits 0", ok.exitCode === 0 && !ok.timedOut);
  check("correct solution stdout is '16'", ok.stdout.trim() === "16");
  console.log(`   duration ${ok.durationMs}ms`);

  const to = await runPython("import time\ntime.sleep(30)", "", 1000);
  check("timeout kills long-running code", to.timedOut === true);

  const big = await runPython(CORRECT, "1\n5\n4", 5000);
  check("small run completes well under timeout", big.durationMs < 5000);

  console.log("== validation ==");
  const good = await validateSolution(CORRECT, inputs);
  check("correct solution validates solvable", good.solvable === true);
  check("correct solution deterministic", good.deterministic === true);
  check("all tests passed", good.tests.every((t) => t.passed === true));
  check("expected outputs computed by execution", good.tests[0].expected === "16");

  // wrong solution vs correct-derived expected outputs must fail
  const wrongRes = await naiveFailsTests(WRONG, good.tests);
  check("wrong solution fails at least one test", wrongRes.failsAtLeastOne === true);

  // non-deterministic solution must be rejected
  const nondet = await validateSolution(NONDET, inputs);
  check("non-deterministic output rejected", nondet.deterministic === false || nondet.solvable === false);

  // erroring solution must be rejected
  const errRes = await validateSolution("import sys\nsys.exit(1)\n", inputs);
  check("crashing solution rejected", errRes.solvable === false);

  console.log("== similarity ==");
  const s = jaccard(
    tokenize("sum all array elements above threshold value"),
    tokenize("total of array items greater than cutoff")
  );
  check("jaccard similarity is between 0 and 1", s >= 0 && s <= 1);
  const s2 = jaccard(tokenize("alpha beta gamma"), tokenize("alpha beta gamma"));
  check("identical texts score 1", Math.abs(s2 - 1) < 1e-9);

  if (failures > 0) {
    console.log(`\n${failures} check(s) FAILED`);
    process.exit(1);
  }
  console.log("\nAll self-checks passed.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
