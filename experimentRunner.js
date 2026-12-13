import { hashConfig } from "./prng.js";
import { transformAndSplitDataset } from "./dataTransform.js";
import { runCounterfactualAnalysis } from "./counterfactualEngine.js";
import { runGeneralizationEvaluation } from "./evaluationEngine.js";
import { fitBrowserModel } from "./modelAdapter.js";
import { runRepresentationAnalysis } from "./representationAnalyzer.js";
import { generateDistributionShift } from "./shiftGenerator.js";
import { runShortcutAnalysis } from "./shortcutDetector.js";
import { runStatisticalInference } from "./statisticalEngine.js";
import { saveExperimentRecord } from "./experimentRegistry.js";
import {
  SCHEMA_VERSION
} from "./schema.js";
async function executeDiagnosticPipeline(input) {
  const {
    dataset,
    transformConfig,
    shiftConfig,
    modelConfig,
    projectionMethod,
    counterfactualFeatureIndex,
    hypothesis,
    persist = true
  } = input;
  const split = transformAndSplitDataset(dataset, transformConfig);
  const effectiveModelConfig = dataset.taskType === "regression" ? { ...modelConfig, kind: "ridge_regression" } : modelConfig;
  const model = fitBrowserModel(
    split.trainSamples,
    split.trainTargets,
    dataset.taskType,
    effectiveModelConfig
  );
  const shifted = generateDistributionShift(
    split.evalSamples,
    split.evalTargets,
    split.evalGroups,
    dataset.taskType,
    shiftConfig,
    dataset.spuriousFeatureIndex
  );
  const idPreds = model.predict(shifted.idSamples, shifted.idTargets);
  const oodPreds = model.predict(shifted.oodSamples, shifted.oodTargets);
  const shortcut = runShortcutAnalysis(
    model,
    shifted.idSamples,
    shifted.idTargets,
    shifted.idGroups,
    dataset.featureNames,
    dataset.spuriousFeatureIndex ?? 0,
    shiftConfig.seed
  );
  const counterfactual = runCounterfactualAnalysis(
    model,
    shifted.idSamples,
    shifted.idTargets,
    dataset.featureNames,
    counterfactualFeatureIndex,
    shiftConfig.seed
  );
  const cfSamples = counterfactual.counterfactualExamples.map((e) => e.intervenedFeatures);
  const cfTargets = counterfactual.counterfactualExamples.map((e) => e.intervenedPred);
  const cfPreds = model.predict(cfSamples, cfTargets);
  const representation = runRepresentationAnalysis(
    shifted.idSamples,
    shifted.oodSamples,
    idPreds,
    oodPreds,
    cfSamples,
    cfPreds,
    projectionMethod,
    shiftConfig.seed
  );
  const evaluation = runGeneralizationEvaluation(
    model,
    shifted,
    idPreds,
    oodPreds,
    dataset.domainLabels,
    shiftConfig.seed
  );
  const statistics = runStatisticalInference(
    idPreds,
    oodPreds,
    shiftConfig.seed
  );
  const configHash = hashConfig({
    datasetId: dataset.id,
    transformConfig,
    shiftConfig,
    modelConfig: effectiveModelConfig,
    projectionMethod,
    counterfactualFeatureIndex
  });
  const limitations = [
    dataset.isSynthetic ? "Experiment utilizes synthetic data; results characterize controlled mathematical regimes rather than real-world empirical populations." : "Empirical dataset evaluated with lightweight in-browser estimators; complex deep vision/language backbones require external model bridges.",
    "Counterfactual interventions probe the fitted decision surface f(x) rather than a validated real-world structural causal graph.",
    `t-SNE / k-NN representation projections are capped at N<=276 points for interactive responsiveness; exact PCA & CKA operate on full evaluation subsets.`
  ];
  const record = {
    schemaVersion: SCHEMA_VERSION,
    experimentId: `exp-${shiftConfig.seed}-${configHash.slice(4)}-${Date.now().toString(36)}`,
    configHash,
    timestampIso: (/* @__PURE__ */ new Date()).toISOString(),
    title: `${dataset.name} \xB7 ${shiftConfig.shiftType} (${shiftConfig.severity.toFixed(2)})`,
    hypothesis,
    datasetId: dataset.id,
    datasetName: dataset.name,
    isSynthetic: dataset.isSynthetic,
    seed: shiftConfig.seed,
    transformConfig,
    shiftConfig,
    modelConfig: effectiveModelConfig,
    evaluation,
    shortcut,
    counterfactual,
    representation,
    statistics,
    limitations
  };
  if (persist) {
    await saveExperimentRecord(record);
  }
  return { record, shifted };
}
export {
  executeDiagnosticPipeline
};
