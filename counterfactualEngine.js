import {
  SCHEMA_VERSION
} from "./schema.js";
function runCounterfactualAnalysis(model, samples, targets, featureNames, targetFeatureIndex = 0, seed = 42) {
  const n = samples.length;
  const d = samples[0]?.length ?? 1;
  const featIdx = Math.min(Math.max(0, targetFeatureIndex), d - 1);
  const featName = featureNames[featIdx] ?? `f_${featIdx}`;
  const basePreds = model.predict(samples, targets);
  const sweepDeltas = [-3, -2, -1, -0.5, 0, 0.5, 1, 2, 3];
  const sweepMeanProb = [];
  const sweepFlipRate = [];
  for (const delta of sweepDeltas) {
    const intervened = samples.map((row) => {
      const copy = [...row];
      copy[featIdx] += delta;
      return copy;
    });
    const preds = model.predict(intervened, targets);
    let probSum = 0;
    let flips = 0;
    for (let i = 0; i < n; i++) {
      const p1 = preds[i].probabilities ? preds[i].probabilities[1] : preds[i].yPred;
      probSum += p1;
      if (model.taskType === "classification") {
        if (preds[i].yPred !== basePreds[i].yPred) flips++;
      } else if (Math.abs(preds[i].yPred - basePreds[i].yPred) > 0.5) {
        flips++;
      }
    }
    sweepMeanProb.push(probSum / Math.max(1, n));
    sweepFlipRate.push(flips / Math.max(1, n));
  }
  const maxExamples = Math.min(48, n);
  const counterfactualExamples = [];
  const transitionMatrix = [
    [0, 0],
    [0, 0]
  ];
  let totalL2 = 0;
  let flipCount = 0;
  for (let i = 0; i < maxExamples; i++) {
    const xOrig = samples[i];
    const base = basePreds[i];
    const origPred = model.taskType === "classification" ? base.yPred : base.yPred >= 0 ? 1 : 0;
    const origProb = base.probabilities ? base.probabilities[1] : base.yPred;
    let bestX = [...xOrig];
    let bestPred = base;
    let bestDist = Infinity;
    let foundFlip = false;
    for (let step = -16; step <= 16; step++) {
      if (step === 0) continue;
      const delta = step * 0.25;
      const candidate = [...xOrig];
      candidate[featIdx] += delta;
      const pred = model.predictSingle(candidate, targets[i]);
      const flipped = model.taskType === "classification" ? pred.yPred !== base.yPred : Math.abs(pred.yPred - base.yPred) > 0.6;
      const dist = Math.abs(delta);
      if (flipped && dist < bestDist) {
        bestDist = dist;
        bestX = candidate;
        bestPred = pred;
        foundFlip = true;
      }
    }
    if (!foundFlip) {
      for (const scale of [1, -1, 2, -2]) {
        const candidate = xOrig.map((v, j) => j === featIdx ? v + scale * 2.5 : v + scale * 0.8);
        const pred = model.predictSingle(candidate, targets[i]);
        const flipped = model.taskType === "classification" ? pred.yPred !== base.yPred : Math.abs(pred.yPred - base.yPred) > 0.6;
        let sq = 0;
        for (let j = 0; j < d; j++) sq += (candidate[j] - xOrig[j]) ** 2;
        const dist = Math.sqrt(sq);
        if (flipped && dist < bestDist) {
          bestDist = dist;
          bestX = candidate;
          bestPred = pred;
          foundFlip = true;
        }
      }
    }
    if (!foundFlip) {
      bestX = [...xOrig];
      bestX[featIdx] += 2;
      bestPred = model.predictSingle(bestX, targets[i]);
      bestDist = 2;
    } else {
      flipCount++;
    }
    totalL2 += bestDist;
    const newPredClass = model.taskType === "classification" ? bestPred.yPred : bestPred.yPred >= 0 ? 1 : 0;
    transitionMatrix[origPred][newPredClass]++;
    counterfactualExamples.push({
      sampleIndex: i,
      originalFeatures: xOrig,
      intervenedFeatures: bestX,
      originalPred: base.yPred,
      intervenedPred: bestPred.yPred,
      originalProb: origProb,
      intervenedProb: bestPred.probabilities ? bestPred.probabilities[1] : bestPred.yPred,
      l2Distance: bestDist,
      flipped: foundFlip
    });
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    seed,
    targetFeatureIndex: featIdx,
    targetFeatureName: featName,
    sweepDeltas,
    sweepMeanProb,
    sweepFlipRate,
    transitionMatrix,
    counterfactualExamples,
    meanCounterfactualL2: totalL2 / Math.max(1, maxExamples),
    overallFlipRate: flipCount / Math.max(1, maxExamples),
    causalDisclaimer: "Methodological Boundary: Interventions reported here modify estimator inputs x_j -> x_j + delta to characterize the fitted decision function f(x). They do not constitute real-world structural causal interventions do(X_j) without a validated Structural Causal Model.",
    causalDisclaimerFa: "\u0645\u0631\u0632 \u0631\u0648\u0634\u200C\u0634\u0646\u0627\u062E\u062A\u06CC: \u0645\u062F\u0627\u062E\u0644\u0627\u062A \u0627\u06CC\u0646 \u0628\u062E\u0634 \u0648\u0631\u0648\u062F\u06CC\u200C\u0647\u0627\u06CC \u062A\u062E\u0645\u06CC\u0646\u200C\u06AF\u0631 \u0631\u0627 \u062A\u063A\u06CC\u06CC\u0631 \u0645\u06CC\u200C\u062F\u0647\u0646\u062F \u062A\u0627 \u062A\u0627\u0628\u0639 \u062A\u0635\u0645\u06CC\u0645 \u0628\u0631\u0627\u0632\u0634\u200C\u0634\u062F\u0647 f(x) \u06A9\u0627\u0648\u06CC\u062F\u0647 \u0634\u0648\u062F \u0648 \u0628\u062F\u0648\u0646 \u0645\u062F\u0644 \u0639\u0644\u0651\u06CC \u0633\u0627\u062E\u062A\u0627\u0631\u06CC \u0645\u0639\u062A\u0628\u0631\u060C \u0628\u06CC\u0627\u0646\u06AF\u0631 \u0645\u062F\u0627\u062E\u0644\u0647 \u0639\u0644\u0651\u06CC \u0648\u0627\u0642\u0639\u06CC \u062F\u0631 \u062C\u0647\u0627\u0646 \u0646\u06CC\u0633\u062A\u0646\u062F."
  };
}
export {
  runCounterfactualAnalysis
};
