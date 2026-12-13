import { SeededRandom } from "./prng.js";
import {
  SCHEMA_VERSION
} from "./schema.js";
function computeCalibrationMetrics(preds, numBins = 10) {
  const n = preds.length;
  const bins = Array.from({ length: numBins }, (_, idx) => ({
    binIndex: idx,
    lower: idx / numBins,
    upper: (idx + 1) / numBins,
    count: 0,
    meanConfidence: 0,
    empiricalAccuracy: 0
  }));
  if (n === 0) {
    return { ece: 0, mce: 0, brierScore: 0, nll: 0, bins };
  }
  let brierSum = 0;
  let nllSum = 0;
  for (const p of preds) {
    const p1 = p.probabilities ? p.probabilities[1] : p.confidence;
    const conf = Math.max(0, Math.min(1, p.confidence));
    const binIdx = Math.min(numBins - 1, Math.floor(conf * numBins));
    bins[binIdx].count++;
    bins[binIdx].meanConfidence += conf;
    bins[binIdx].empiricalAccuracy += p.correct ? 1 : 0;
    const y = p.yTrue >= 0.5 ? 1 : 0;
    const probForTrue = y === 1 ? p1 : 1 - p1;
    brierSum += (p1 - y) * (p1 - y);
    nllSum += -Math.log(Math.max(1e-7, probForTrue));
  }
  let ece = 0;
  let mce = 0;
  for (const b of bins) {
    if (b.count > 0) {
      b.meanConfidence /= b.count;
      b.empiricalAccuracy /= b.count;
      const gap = Math.abs(b.empiricalAccuracy - b.meanConfidence);
      ece += b.count / n * gap;
      if (gap > mce) mce = gap;
    }
  }
  return {
    ece,
    mce,
    brierScore: brierSum / n,
    nll: nllSum / n,
    bins
  };
}
function computeDomainMetrics(preds, taskType) {
  const n = preds.length;
  if (n === 0) {
    return {
      sampleCount: 0,
      accuracy: 0,
      rmse: 0,
      mae: 0,
      r2: 0,
      ece: 0,
      mce: 0,
      brierScore: 0,
      nll: 0,
      meanConfidence: 0,
      confusionMatrix: [
        [0, 0],
        [0, 0]
      ],
      calibrationBins: [],
      errorConfidenceMean: 0,
      correctConfidenceMean: 0
    };
  }
  let correctCount = 0;
  let sqErr = 0;
  let absErr = 0;
  let ySum = 0;
  let confSum = 0;
  let errConfSum = 0;
  let errConfN = 0;
  let corrConfSum = 0;
  let corrConfN = 0;
  const cm = [
    [0, 0],
    [0, 0]
  ];
  for (const p of preds) {
    ySum += p.yTrue;
    confSum += p.confidence;
    if (p.correct) {
      correctCount++;
      corrConfSum += p.confidence;
      corrConfN++;
    } else {
      errConfSum += p.confidence;
      errConfN++;
    }
    const diff = p.yPred - p.yTrue;
    sqErr += diff * diff;
    absErr += Math.abs(diff);
    if (taskType === "classification") {
      const yt = p.yTrue >= 0.5 ? 1 : 0;
      const yp = p.yPred >= 0.5 ? 1 : 0;
      cm[yt][yp]++;
    }
  }
  const yMean = ySum / n;
  let ssTot = 0;
  for (const p of preds) ssTot += (p.yTrue - yMean) ** 2;
  const rmse = Math.sqrt(sqErr / n);
  const mae = absErr / n;
  const r2 = ssTot > 1e-12 ? 1 - sqErr / ssTot : 0;
  const cal = computeCalibrationMetrics(preds);
  return {
    sampleCount: n,
    accuracy: taskType === "classification" ? correctCount / n : Math.max(0, Math.min(1, r2)),
    rmse,
    mae,
    r2,
    ece: cal.ece,
    mce: cal.mce,
    brierScore: cal.brierScore,
    nll: cal.nll,
    meanConfidence: confSum / n,
    confusionMatrix: cm,
    calibrationBins: cal.bins,
    errorConfidenceMean: errConfN > 0 ? errConfSum / errConfN : 0,
    correctConfidenceMean: corrConfN > 0 ? corrConfSum / corrConfN : 0
  };
}
function runGeneralizationEvaluation(model, shifted, idPreds, oodPreds, domainLabels, seed = 42) {
  const taskType = model.taskType;
  const idMetrics = computeDomainMetrics(idPreds, taskType);
  const oodMetrics = computeDomainMetrics(oodPreds, taskType);
  const generalizationGap = taskType === "classification" ? idMetrics.accuracy - oodMetrics.accuracy : oodMetrics.rmse - idMetrics.rmse;
  const groupCorrect = {};
  for (let i = 0; i < oodPreds.length; i++) {
    const gIdx = shifted.oodGroups[i] ?? 0;
    const label = domainLabels[gIdx] ?? `Group G${gIdx}`;
    if (!groupCorrect[label]) groupCorrect[label] = { right: 0, total: 0 };
    groupCorrect[label].total++;
    if (oodPreds[i].correct) groupCorrect[label].right++;
  }
  const groupAccuracies = {};
  let worstGroupAccuracy = 1;
  for (const [label, stat] of Object.entries(groupCorrect)) {
    const acc = stat.total > 0 ? stat.right / stat.total : 0;
    groupAccuracies[label] = acc;
    if (acc < worstGroupAccuracy) worstGroupAccuracy = acc;
  }
  if (Object.keys(groupAccuracies).length === 0) {
    worstGroupAccuracy = oodMetrics.accuracy;
  }
  const rng = new SeededRandom(seed + 77);
  const robustnessCurve = shifted.sweepDatasets.map((step) => {
    const preds = model.predict(step.samples, step.targets);
    const metrics = computeDomainMetrics(preds, taskType);
    const bootAccs = [];
    const m = preds.length;
    for (let b = 0; b < 150; b++) {
      let ok = 0;
      for (let k = 0; k < m; k++) {
        const idx = rng.int(0, m - 1);
        if (preds[idx].correct) ok++;
      }
      bootAccs.push(ok / Math.max(1, m));
    }
    bootAccs.sort((a, b) => a - b);
    return {
      severity: step.severity,
      accuracy: metrics.accuracy,
      rmse: metrics.rmse,
      ece: metrics.ece,
      ciLow: bootAccs[Math.floor(bootAccs.length * 0.025)] ?? metrics.accuracy,
      ciHigh: bootAccs[Math.floor(bootAccs.length * 0.975)] ?? metrics.accuracy
    };
  });
  let aurc = 0;
  for (let i = 1; i < robustnessCurve.length; i++) {
    const prev = robustnessCurve[i - 1];
    const curr = robustnessCurve[i];
    aurc += 0.5 * (prev.accuracy + curr.accuracy) * Math.abs(curr.severity - prev.severity);
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    taskType,
    idMetrics,
    oodMetrics,
    generalizationGap,
    worstGroupAccuracy,
    groupAccuracies,
    robustnessCurve,
    aurc
  };
}
export {
  computeCalibrationMetrics,
  computeDomainMetrics,
  runGeneralizationEvaluation
};
