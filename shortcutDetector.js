import { SeededRandom } from "./prng.js";
import {
  SCHEMA_VERSION
} from "./schema.js";
function pearsonCorr(a, b) {
  const n = a.length;
  if (n < 2) return 0;
  let meanA = 0;
  let meanB = 0;
  for (let i = 0; i < n; i++) {
    meanA += a[i];
    meanB += b[i];
  }
  meanA /= n;
  meanB /= n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const den = Math.sqrt(denA * denB);
  return den > 1e-12 ? num / den : 0;
}
function estimateMutualInfo(x, y, bins = 8) {
  const n = x.length;
  if (n < 4) return 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    if (x[i] < minX) minX = x[i];
    if (x[i] > maxX) maxX = x[i];
    if (y[i] < minY) minY = y[i];
    if (y[i] > maxY) maxY = y[i];
  }
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const yBins = Math.min(4, new Set(y).size <= 2 ? 2 : 4);
  const joint = Array.from({ length: bins }, () => new Array(yBins).fill(0));
  const px = new Array(bins).fill(0);
  const py = new Array(yBins).fill(0);
  for (let i = 0; i < n; i++) {
    const bx = Math.min(bins - 1, Math.floor((x[i] - minX) / spanX * bins));
    const by = Math.min(yBins - 1, Math.floor((y[i] - minY) / spanY * yBins));
    joint[bx][by]++;
    px[bx]++;
    py[by]++;
  }
  let mi = 0;
  for (let bx = 0; bx < bins; bx++) {
    for (let by = 0; by < yBins; by++) {
      const c = joint[bx][by];
      if (c > 0) {
        const pxy = c / n;
        const pProd = px[bx] / n * (py[by] / n);
        if (pProd > 0) mi += pxy * Math.log(pxy / pProd);
      }
    }
  }
  return Math.max(0, mi);
}
function normalTwoSidedP(z) {
  const absZ = Math.abs(z);
  const t = 1 / (1 + 0.2316419 * absZ);
  const d = 0.3989422804014327 * Math.exp(-0.5 * absZ * absZ);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return Math.max(1e-12, Math.min(1, 2 * p));
}
function mcnemarPairedP(baseCorrect, modCorrect) {
  let b01 = 0;
  let b10 = 0;
  for (let i = 0; i < baseCorrect.length; i++) {
    if (baseCorrect[i] && !modCorrect[i]) b10++;
    else if (!baseCorrect[i] && modCorrect[i]) b01++;
  }
  const sum = b01 + b10;
  if (sum === 0) return 1;
  const chiSq = Math.pow(Math.max(0, Math.abs(b10 - b01) - 1), 2) / sum;
  return normalTwoSidedP(Math.sqrt(chiSq));
}
function runShortcutAnalysis(model, samples, targets, groups, featureNames, spuriousIdx = 0, seed = 42) {
  const rng = new SeededRandom(seed);
  const n = samples.length;
  const d = samples[0]?.length ?? 0;
  const basePreds = model.predict(samples, targets);
  const baseCorrect = basePreds.map((p) => p.correct);
  const baseAccuracy = baseCorrect.filter(Boolean).length / Math.max(1, n);
  let g0Right = 0;
  let g0Total = 0;
  let g1Right = 0;
  let g1Total = 0;
  for (let i = 0; i < n; i++) {
    if (groups[i] === 1) {
      g1Total++;
      if (baseCorrect[i]) g1Right++;
    } else {
      g0Total++;
      if (baseCorrect[i]) g0Right++;
    }
  }
  const alignedGroupAccuracy = g0Total > 0 ? g0Right / g0Total : baseAccuracy;
  const conflictingGroupAccuracy = g1Total > 0 ? g1Right / g1Total : baseAccuracy;
  const worstGroupAccuracy = Math.min(alignedGroupAccuracy, conflictingGroupAccuracy);
  const safeSpuriousIdx = Math.min(Math.max(0, spuriousIdx), d - 1);
  const bgSwappedSamples = samples.map((row) => {
    const copy = [...row];
    copy[safeSpuriousIdx] = -copy[safeSpuriousIdx];
    return copy;
  });
  const bgPreds = model.predict(bgSwappedSamples, targets);
  const bgAcc = bgPreds.filter((p) => p.correct).length / Math.max(1, n);
  const backgroundSensitivityDrop = Math.max(0, baseAccuracy - bgAcc);
  const rawMetrics = [];
  for (let j = 0; j < d; j++) {
    const col = samples.map((r) => r[j]);
    const corr = pearsonCorr(col, targets);
    const mi = estimateMutualInfo(col, targets);
    const shuffledCol = rng.shuffle(col);
    const ablatedSamples = samples.map((r, i) => {
      const c = [...r];
      c[j] = shuffledCol[i];
      return c;
    });
    const ablatedPreds = model.predict(ablatedSamples, targets);
    const ablatedCorrect = ablatedPreds.map((p) => p.correct);
    const ablatedAcc = ablatedCorrect.filter(Boolean).length / Math.max(1, n);
    const accDrop = Math.max(0, baseAccuracy - ablatedAcc);
    const cfSamples = samples.map((r) => {
      const c = [...r];
      c[j] = -c[j];
      return c;
    });
    const cfPreds = model.predict(cfSamples, targets);
    let flips = 0;
    for (let i = 0; i < n; i++) {
      if (model.taskType === "classification") {
        if (cfPreds[i].yPred !== basePreds[i].yPred) flips++;
      } else {
        if (Math.abs(cfPreds[i].yPred - basePreds[i].yPred) > 0.5) flips++;
      }
    }
    const flipRate = flips / Math.max(1, n);
    const rawP = mcnemarPairedP(baseCorrect, ablatedCorrect);
    const groupDisparity = Math.max(0, alignedGroupAccuracy - conflictingGroupAccuracy);
    const vuln = Math.min(
      1,
      0.35 * accDrop * 2.5 + 0.35 * flipRate + 0.3 * Math.abs(corr) * (0.4 + groupDisparity)
    );
    rawMetrics.push({
      featureIndex: j,
      featureName: featureNames[j] ?? `f_${j}`,
      spuriousCorrelation: corr,
      mutualInfoEstimate: mi,
      ablationAccuracyDrop: accDrop,
      counterfactualFlipRate: flipRate,
      rawP,
      vulnerabilityScore: vuln
    });
  }
  const indexed = rawMetrics.map((m, idx) => ({ idx, p: m.rawP })).sort((a, b) => a.p - b.p);
  const holmP = new Array(d).fill(1);
  let runningMax = 0;
  for (let rank = 0; rank < indexed.length; rank++) {
    const adj = Math.min(1, indexed[rank].p * (d - rank));
    runningMax = Math.max(runningMax, adj);
    holmP[indexed[rank].idx] = runningMax;
  }
  const features = rawMetrics.map((m, idx) => {
    const pAdj = holmP[idx];
    let classification = "no_significant_shortcut";
    if (pAdj < 0.05 && (m.ablationAccuracyDrop >= 0.04 || m.counterfactualFlipRate >= 0.12) && (idx === safeSpuriousIdx || alignedGroupAccuracy - conflictingGroupAccuracy > 0.08)) {
      classification = "statistically_supported_shortcut";
    } else if (m.vulnerabilityScore >= 0.16 || m.counterfactualFlipRate >= 0.08) {
      classification = "suspected_shortcut";
    }
    return {
      featureIndex: m.featureIndex,
      featureName: m.featureName,
      spuriousCorrelation: m.spuriousCorrelation,
      mutualInfoEstimate: m.mutualInfoEstimate,
      ablationAccuracyDrop: m.ablationAccuracyDrop,
      counterfactualFlipRate: m.counterfactualFlipRate,
      pValueHolm: pAdj,
      vulnerabilityScore: m.vulnerabilityScore,
      classification
    };
  });
  const overallVulnerabilityScore = Math.min(
    1,
    0.45 * backgroundSensitivityDrop * 2 + 0.35 * Math.max(0, alignedGroupAccuracy - conflictingGroupAccuracy) + 0.2 * Math.max(...features.map((f) => f.vulnerabilityScore), 0)
  );
  return {
    schemaVersion: SCHEMA_VERSION,
    seed,
    sampleCount: n,
    baselineAccuracy: baseAccuracy,
    backgroundSensitivityDrop,
    alignedGroupAccuracy,
    conflictingGroupAccuracy,
    worstGroupAccuracy,
    overallVulnerabilityScore,
    features,
    statisticalNote: "Suspected shortcuts exhibit elevated correlation or perturbation sensitivity; statistically supported shortcuts additionally survive paired McNemar testing with Holm-Bonferroni correction (alpha=0.05) alongside subgroup disparity.",
    statisticalNoteFa: "\u0645\u06CC\u0627\u0646\u200C\u0628\u0631\u0647\u0627\u06CC \u0645\u0634\u06A9\u0648\u06A9 \u0635\u0631\u0641\u0627\u064B \u0647\u0645\u0628\u0633\u062A\u06AF\u06CC \u06CC\u0627 \u062D\u0633\u0627\u0633\u06CC\u062A \u0628\u0627\u0644\u0627 \u0646\u0634\u0627\u0646 \u0645\u06CC\u200C\u062F\u0647\u0646\u062F\u061B \u0645\u06CC\u0627\u0646\u200C\u0628\u0631\u0647\u0627\u06CC \u062A\u0627\u06CC\u06CC\u062F\u0634\u062F\u0647 \u0622\u0645\u0627\u0631\u06CC \u0639\u0644\u0627\u0648\u0647 \u0628\u0631 \u0634\u06A9\u0627\u0641 \u0632\u06CC\u0631\u06AF\u0631\u0648\u0647\u060C \u0622\u0632\u0645\u0648\u0646 \u0632\u0648\u062C\u06CC \u0645\u06A9\u200C\u0646\u0645\u0627\u0631 \u0631\u0627 \u0628\u0627 \u0627\u0635\u0644\u0627\u062D \u0647\u0648\u0644\u0645-\u0628\u0648\u0646\u0641\u0631\u0648\u0646\u06CC (alpha=0.05) \u0645\u06CC\u200C\u06AF\u0630\u0631\u0627\u0646\u0646\u062F."
  };
}
export {
  runShortcutAnalysis
};
