import { computePreferenceScore, evaluateHardFilter } from "./match";
import { applyStrategicScores, estimateProbability, type MonteCarloBucketCache } from "./probability";
import type {
  EvaluatedFormasi,
  FormasiCombined,
  HardFilterResult,
  ModelParamsConfig,
  PassingGradeConfig,
  PreferenceWeights,
  ProbabilityResult,
  ProdiMapConfig,
  UserProfile,
} from "./types";

export interface EvaluatedSummary {
  filter: HardFilterResult;
  preferensiScore: number;
  probability: ProbabilityResult;
  strategisScore: number;
}

export type WorkerRequest =
  | {
      type: "init_dataset";
      formasiList: FormasiCombined[];
      passingGrade: PassingGradeConfig;
      modelParams: ModelParamsConfig;
      prodiMap: ProdiMapConfig;
    }
  | {
      type: "evaluate_all";
      requestId: number;
      profile: UserProfile;
      weights: PreferenceWeights;
    }
  | {
      type: "what_if";
      requestId: number;
      profile: UserProfile;
      formasi: FormasiCombined;
      overrideSkdTotal: number;
    };

export type WorkerResponse =
  | { type: "evaluate_all_result"; requestId: number; summaries: EvaluatedSummary[] }
  | { type: "what_if_result"; requestId: number; probability: ProbabilityResult };

let cachedFormasiList: FormasiCombined[] = [];
let cachedPassingGrade: PassingGradeConfig | null = null;
let cachedModelParams: ModelParamsConfig | null = null;
let cachedProdiMap: ProdiMapConfig | null = null;

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  if (msg.type === "init_dataset") {
    cachedFormasiList = msg.formasiList;
    cachedPassingGrade = msg.passingGrade;
    cachedModelParams = msg.modelParams;
    cachedProdiMap = msg.prodiMap;
    return;
  }

  if (msg.type === "evaluate_all") {
    if (!cachedPassingGrade || !cachedModelParams || !cachedProdiMap) return;
    const mcCache: MonteCarloBucketCache = new Map();
    const bulkIterations = cachedFormasiList.length > 200 ? 1000 : undefined;
    const raw: EvaluatedFormasi[] = cachedFormasiList.map((formasi) => {
      const filter = evaluateHardFilter(msg.profile, formasi, cachedProdiMap!, cachedModelParams!);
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
        cachedPassingGrade!,
        cachedModelParams!,
        undefined,
        "2026-12-02",
        bulkIterations,
        mcCache
      );
      return {
        formasi,
        filter,
        preferensiScore,
        probability,
        strategisScore: 0,
      };
    });
    const evaluated = applyStrategicScores(raw);
    const summaries: EvaluatedSummary[] = evaluated.map((item) => ({
      filter: item.filter,
      preferensiScore: item.preferensiScore,
      probability: item.probability,
      strategisScore: item.strategisScore,
    }));
    const response: WorkerResponse = {
      type: "evaluate_all_result",
      requestId: msg.requestId,
      summaries,
    };
    self.postMessage(response);
    return;
  }

  if (msg.type === "what_if") {
    if (!cachedPassingGrade || !cachedModelParams || !cachedProdiMap) return;
    const filter = evaluateHardFilter(msg.profile, msg.formasi, cachedProdiMap, cachedModelParams);
    const probability = estimateProbability(
      msg.profile,
      msg.formasi,
      filter,
      cachedPassingGrade,
      cachedModelParams,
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
