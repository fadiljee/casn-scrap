import { computePreferenceScore, evaluateHardFilter } from "./match";
import { applyStrategicScores, estimateProbability } from "./probability";
import type {
  EvaluatedFormasi,
  FormasiCombined,
  ModelParamsConfig,
  PassingGradeConfig,
  PreferenceWeights,
  ProbabilityResult,
  ProdiMapConfig,
  UserProfile,
} from "./types";

export type WorkerRequest =
  | {
      type: "evaluate_all";
      requestId: number;
      profile: UserProfile;
      formasiList: FormasiCombined[];
      weights: PreferenceWeights;
      passingGrade: PassingGradeConfig;
      modelParams: ModelParamsConfig;
      prodiMap: ProdiMapConfig;
    }
  | {
      type: "what_if";
      requestId: number;
      profile: UserProfile;
      formasi: FormasiCombined;
      overrideSkdTotal: number;
      passingGrade: PassingGradeConfig;
      modelParams: ModelParamsConfig;
      prodiMap: ProdiMapConfig;
    };

export type WorkerResponse =
  | { type: "evaluate_all_result"; requestId: number; results: EvaluatedFormasi[] }
  | { type: "what_if_result"; requestId: number; probability: ProbabilityResult };

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  if (msg.type === "evaluate_all") {
    const bulkIterations =
      msg.formasiList.length > 2500 ? 120 : msg.formasiList.length > 200 ? 400 : undefined;
    const raw: EvaluatedFormasi[] = msg.formasiList.map((formasi) => {
      const filter = evaluateHardFilter(msg.profile, formasi, msg.prodiMap, msg.modelParams);
      const preferensiScore = computePreferenceScore(
        msg.profile,
        formasi,
        filter.prodiMatch,
        msg.weights
      );
      const probability = estimateProbability(
        msg.profile,
        formasi,
        filter,
        msg.passingGrade,
        msg.modelParams,
        undefined,
        "2026-12-02",
        bulkIterations
      );
      return {
        formasi,
        filter,
        preferensiScore,
        probability,
        strategisScore: 0,
      };
    });
    const results = applyStrategicScores(raw);
    const response: WorkerResponse = {
      type: "evaluate_all_result",
      requestId: msg.requestId,
      results,
    };
    self.postMessage(response);
    return;
  }

  if (msg.type === "what_if") {
    const filter = evaluateHardFilter(msg.profile, msg.formasi, msg.prodiMap, msg.modelParams);
    const probability = estimateProbability(
      msg.profile,
      msg.formasi,
      filter,
      msg.passingGrade,
      msg.modelParams,
      msg.overrideSkdTotal
    );
    const response: WorkerResponse = {
      type: "what_if_result",
      requestId: msg.requestId,
      probability,
    };
    self.postMessage(response);
  }
};
