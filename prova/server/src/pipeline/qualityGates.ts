import { generateNaiveSolution } from "./naiveGenerator.js";
import { naiveFailsTests } from "./validator.js";
import { maxSimilarity } from "../utils/similarity.js";
import { repository } from "../store/repository.js";
import type { ProblemDraft, TestCase } from "../schemas.js";
import { logger } from "../utils/logger.js";

export interface QualityGateOptions {
  antiTrivial: boolean;
  duplicate: boolean;
  duplicateThreshold: number;
}

export interface QualityGateResult {
  antiTrivialPassed: boolean | null;
  duplicateScore: number;
  duplicateMatchId: string | null;
  failureReason: string | null;
  status: "Verified" | "Failed" | "Duplicate";
  naiveModel: string | null;
  antiTrivialCheck: "Passed" | "Failed" | "Skipped";
  duplicateCheck: "Passed" | "Rejected" | "Skipped";
}

export async function runQualityGates(
  draft: ProblemDraft,
  tests: TestCase[],
  emit?: (msg: string) => void,
  opts: QualityGateOptions = { antiTrivial: true, duplicate: true, duplicateThreshold: 0.85 }
): Promise<QualityGateResult> {
  // Gate A: anti-triviality - the naive solution must fail at least one test
  let antiTrivialPassed: boolean | null = null;
  let antiTrivialCheck: QualityGateResult["antiTrivialCheck"] = "Skipped";
  let naiveModel: string | null = null;

  if (opts.antiTrivial) {
    emit?.("quality gate: generating naive solution");
    try {
      const naive = await generateNaiveSolution(draft);
      naiveModel = `${naive.provider}/${naive.model}`;
      const { failsAtLeastOne } = await naiveFailsTests(naive.data.code, tests);
      antiTrivialPassed = failsAtLeastOne;
      antiTrivialCheck = failsAtLeastOne ? "Passed" : "Failed";
      emit?.(
        failsAtLeastOne
          ? "anti-triviality passed: naive solution fails tests as required"
          : "anti-triviality FAILED: naive solution passed all tests"
      );
    } catch (err) {
      logger.warn("Naive solution generation failed; treating gate as failed", err);
      emit?.("anti-triviality check could not run - gate failed");
      antiTrivialPassed = false;
      antiTrivialCheck = "Failed";
    }
  } else {
    emit?.("anti-triviality gate skipped by request");
  }

  // Duplicate similarity is always measured (cheap, local) but the reject
  // decision only applies when the duplicate gate is enabled.
  emit?.("quality gate: duplicate similarity check");
  const verified = await repository.verifiedStatements();
  const { score, matchId } = maxSimilarity(draft.statement, verified);
  emit?.(
    `duplicate score ${score.toFixed(2)}${matchId ? ` (closest: ${matchId})` : ""}`
  );

  if (!opts.antiTrivial) {
    // gate skipped: this run makes no claim about triviality
    if (opts.duplicate && score >= opts.duplicateThreshold) {
      return {
        antiTrivialPassed: null,
        duplicateScore: score,
        duplicateMatchId: matchId,
        failureReason: `near-duplicate of ${matchId ?? "existing task"} (score ${score.toFixed(2)})`,
        status: "Duplicate",
        naiveModel,
        antiTrivialCheck: "Skipped",
        duplicateCheck: "Rejected",
      };
    }
    return {
      antiTrivialPassed: null,
      duplicateScore: score,
      duplicateMatchId: matchId,
      failureReason: null,
      status: "Verified",
      naiveModel,
      antiTrivialCheck: "Skipped",
      duplicateCheck: opts.duplicate ? "Passed" : "Skipped",
    };
  }

  if (!antiTrivialPassed) {
    return {
      antiTrivialPassed: false,
      duplicateScore: score,
      duplicateMatchId: matchId,
      failureReason: "tests too weak - naive solution passed",
      status: "Failed",
      naiveModel,
      antiTrivialCheck: "Failed",
      duplicateCheck: opts.duplicate ? "Passed" : "Skipped",
    };
  }
  if (opts.duplicate && score >= opts.duplicateThreshold) {
    return {
      antiTrivialPassed: true,
      duplicateScore: score,
      duplicateMatchId: matchId,
      failureReason: `near-duplicate of ${matchId ?? "existing task"} (score ${score.toFixed(2)})`,
      status: "Duplicate",
      naiveModel,
      antiTrivialCheck: "Passed",
      duplicateCheck: "Rejected",
    };
  }
  return {
    antiTrivialPassed: true,
    duplicateScore: score,
    duplicateMatchId: matchId,
    failureReason: null,
    status: "Verified",
    naiveModel,
    antiTrivialCheck: "Passed",
    duplicateCheck: opts.duplicate ? "Passed" : "Skipped",
  };
}
