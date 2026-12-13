import { SeededRandom } from "./prng.js";
import {
  SCHEMA_VERSION
} from "./schema.js";
function normalTwoSidedP(z) {
  const absZ = Math.abs(z);
  const t = 1 / (1 + 0.2316419 * absZ);
  const d = 0.3989422804014327 * Math.exp(-0.5 * absZ * absZ);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return Math.max(1e-12, Math.min(1, 2 * p));
}
function computeMcNemarTest(idPreds, oodPreds) {
  const n = Math.min(idPreds.length, oodPreds.length);
  let b10 = 0;
  let b01 = 0;
  for (let i = 0; i < n; i++) {
    if (idPreds[i].correct && !oodPreds[i].correct) b10++;
    else if (!idPreds[i].correct && oodPreds[i].correct) b01++;
  }
  const totalDisc = b10 + b01;
  if (totalDisc === 0) {
    return { chiSquare: 0, pValue: 1, discordantPairs: [b10, b01], sampleSize: n };
  }
  const chiSquare = Math.pow(Math.max(0, Math.abs(b10 - b01) - 1), 2) / totalDisc;
  const pValue = normalTwoSidedP(Math.sqrt(chiSquare));
  return { chiSquare, pValue, discordantPairs: [b10, b01], sampleSize: n };
}
function computeWelchTTest(a, b) {
  const n1 = a.length;
  const n2 = b.length;
  if (n1 < 2 || n2 < 2) return { tStatistic: 0, df: 1, pValue: 1 };
  const mean1 = a.reduce((s, v) => s + v, 0) / n1;
  const mean2 = b.reduce((s, v) => s + v, 0) / n2;
  const var1 = a.reduce((s, v) => s + (v - mean1) ** 2, 0) / (n1 - 1);
  const var2 = b.reduce((s, v) => s + (v - mean2) ** 2, 0) / (n2 - 1);
  const se = Math.sqrt(var1 / n1 + var2 / n2);
  if (se < 1e-12) return { tStatistic: 0, df: n1 + n2 - 2, pValue: 1 };
  const tStatistic = (mean1 - mean2) / se;
  const num = Math.pow(var1 / n1 + var2 / n2, 2);
  const den = Math.pow(var1 / n1, 2) / (n1 - 1) + Math.pow(var2 / n2, 2) / (n2 - 1);
  const df = den > 0 ? num / den : n1 + n2 - 2;
  const zAdj = df < 30 ? tStatistic * Math.sqrt(df / (df + 2)) : tStatistic;
  const pValue = normalTwoSidedP(zAdj);
  return { tStatistic, df, pValue };
}
function holmBonferroniAdjust(hypotheses) {
  const m = hypotheses.length;
  const sorted = hypotheses.map((h, idx) => ({ ...h, idx })).sort((a, b) => a.rawP - b.rawP);
  const out = new Array(m);
  let runningMax = 0;
  for (let k = 0; k < m; k++) {
    const adj = Math.min(1, sorted[k].rawP * (m - k));
    runningMax = Math.max(runningMax, adj);
    out[sorted[k].idx] = {
      hypothesis: sorted[k].hypothesis,
      rawP: sorted[k].rawP,
      adjustedP: runningMax,
      significantAlpha05: runningMax < 0.05
    };
  }
  return out;
}
function runStatisticalInference(idPreds, oodPreds, seed = 42, bootstrapResamples = 500, permutationResamples = 600) {
  const rng = new SeededRandom(seed + 909);
  const nId = idPreds.length;
  const nOod = oodPreds.length;
  const idScores = idPreds.map((p) => p.correct ? 1 : 0);
  const oodScores = oodPreds.map((p) => p.correct ? 1 : 0);
  const idErrors = idPreds.map((p) => Math.abs(p.error));
  const oodErrors = oodPreds.map((p) => Math.abs(p.error));
  const meanId = idScores.reduce((s, v) => s + v, 0) / Math.max(1, nId);
  const meanOod = oodScores.reduce((s, v) => s + v, 0) / Math.max(1, nOod);
  const obsGap = meanId - meanOod;
  const bootId = [];
  const bootOod = [];
  const bootGap = [];
  for (let b = 0; b < bootstrapResamples; b++) {
    let sId = 0;
    for (let i = 0; i < nId; i++) sId += idScores[rng.int(0, nId - 1)];
    const mId = sId / Math.max(1, nId);
    let sOod = 0;
    for (let i = 0; i < nOod; i++) sOod += oodScores[rng.int(0, nOod - 1)];
    const mOod = sOod / Math.max(1, nOod);
    bootId.push(mId);
    bootOod.push(mOod);
    bootGap.push(mId - mOod);
  }
  bootId.sort((a, b) => a - b);
  bootOod.sort((a, b) => a - b);
  bootGap.sort((a, b) => a - b);
  const ci = (arr) => [
    arr[Math.floor(arr.length * 0.025)] ?? 0,
    arr[Math.floor(arr.length * 0.975)] ?? 0
  ];
  const pooled = [...idScores, ...oodScores];
  let extremeCount = 0;
  for (let r = 0; r < permutationResamples; r++) {
    const perm = rng.shuffle(pooled);
    let sumA = 0;
    for (let i = 0; i < nId; i++) sumA += perm[i];
    let sumB = 0;
    for (let i = nId; i < pooled.length; i++) sumB += perm[i];
    const diff = Math.abs(sumA / Math.max(1, nId) - sumB / Math.max(1, nOod));
    if (diff >= Math.abs(obsGap) - 1e-12) extremeCount++;
  }
  const permP = (extremeCount + 1) / (permutationResamples + 1);
  const mcnemar = computeMcNemarTest(idPreds, oodPreds);
  const welch = computeWelchTTest(oodErrors, idErrors);
  const meanErrId = idErrors.reduce((s, v) => s + v, 0) / Math.max(1, nId);
  const meanErrOod = oodErrors.reduce((s, v) => s + v, 0) / Math.max(1, nOod);
  const varErrId = idErrors.reduce((s, v) => s + (v - meanErrId) ** 2, 0) / Math.max(1, nId - 1);
  const varErrOod = oodErrors.reduce((s, v) => s + (v - meanErrOod) ** 2, 0) / Math.max(1, nOod - 1);
  const pooledSd = Math.sqrt(
    ((nId - 1) * varErrId + (nOod - 1) * varErrOod) / Math.max(1, nId + nOod - 2)
  );
  const cohensD = pooledSd > 1e-12 ? (meanErrOod - meanErrId) / pooledSd : 0;
  let gt = 0;
  let lt = 0;
  for (const eo of oodErrors) {
    for (const ei of idErrors) {
      if (eo > ei) gt++;
      else if (eo < ei) lt++;
    }
  }
  const cliffsDelta = (gt - lt) / Math.max(1, nId * nOod);
  const idRight = idScores.filter((v) => v === 1).length + 0.5;
  const idWrong = nId - idScores.filter((v) => v === 1).length + 0.5;
  const oodRight = oodScores.filter((v) => v === 1).length + 0.5;
  const oodWrong = nOod - oodScores.filter((v) => v === 1).length + 0.5;
  const oddsRatio = idRight / idWrong / (oodRight / oodWrong);
  const absD = Math.abs(cohensD);
  const practicalMagnitude = absD < 0.2 ? "negligible" : absD < 0.5 ? "small" : absD < 0.8 ? "medium" : "large";
  const adjustedPValues = holmBonferroniAdjust([
    { hypothesis: "H1: ID vs. OOD Accuracy Shift (Permutation)", rawP: permP },
    { hypothesis: "H2: Paired Prediction Degradation (McNemar)", rawP: mcnemar.pValue },
    { hypothesis: "H3: Prediction Error Magnitude Shift (Welch t)", rawP: welch.pValue }
  ]);
  return {
    schemaVersion: SCHEMA_VERSION,
    seed,
    nId,
    nOod,
    bootstrapResamples,
    permutationResamples,
    idAccuracyCi95: ci(bootId),
    oodAccuracyCi95: ci(bootOod),
    gapCi95: ci(bootGap),
    permutationTest: {
      testName: "Two-Sided Monte Carlo Permutation Test (Accuracy Difference)",
      assumptions: "Exchangeability of domain labels under the null hypothesis H0: Acc(ID) = Acc(OOD).",
      observedStatistic: obsGap,
      pValue: permP,
      sampleSize: nId + nOod
    },
    mcnemarTest: {
      testName: "McNemar's Continuity-Corrected Paired Test",
      assumptions: "Paired binary correctness indicators on aligned evaluation instances.",
      chiSquare: mcnemar.chiSquare,
      pValue: mcnemar.pValue,
      discordantPairs: mcnemar.discordantPairs,
      sampleSize: mcnemar.sampleSize
    },
    welchTTest: {
      testName: "Welch's Unequal-Variance t-Test (|y - p| Error)",
      assumptions: "Independent ID/OOD samples with unequal error variances; Satterthwaite df.",
      tStatistic: welch.tStatistic,
      df: welch.df,
      pValue: welch.pValue,
      sampleSize: nId + nOod
    },
    effectSize: {
      cohensD,
      cliffsDelta,
      oddsRatio,
      practicalMagnitude
    },
    multipleComparisonCorrection: {
      method: "Holm-Bonferroni",
      adjustedPValues
    },
    interpretationWarning: "Statistical Significance != Practical Importance: Low p-values under large N may reflect negligible practical shifts. Always inspect 95% CIs, Cohen d, and Cliff delta alongside adjusted p-values.",
    interpretationWarningFa: "\u0645\u0639\u0646\u0627\u062F\u0627\u0631\u06CC \u0622\u0645\u0627\u0631\u06CC \u0628\u0647 \u0645\u0639\u0646\u0627\u06CC \u0627\u0647\u0645\u06CC\u062A \u0639\u0645\u0644\u06CC \u0646\u06CC\u0633\u062A: \u062F\u0631 \u062D\u062C\u0645 \u0646\u0645\u0648\u0646\u0647\u200C\u0647\u0627\u06CC \u0628\u0632\u0631\u06AF\u060C \u0645\u0642\u0627\u062F\u06CC\u0631 p \u06A9\u0648\u0686\u06A9 \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u062F \u0645\u062A\u0646\u0627\u0638\u0631 \u0628\u0627 \u062A\u063A\u06CC\u06CC\u0631 \u0639\u0645\u0644\u06CC \u0646\u0627\u0686\u06CC\u0632 \u0628\u0627\u0634\u062F. \u0647\u0645\u0648\u0627\u0631\u0647 \u0628\u0627\u0632\u0647 \u0627\u0637\u0645\u06CC\u0646\u0627\u0646 \u06F9\u06F5\u066A\u060C \u0627\u0646\u062F\u0627\u0632\u0647 \u0627\u062B\u0631 \u06A9\u0648\u0647\u0646 \u0648 \u062F\u0644\u062A\u0627\u06CC \u06A9\u0644\u06CC\u0641 \u0631\u0627 \u0647\u0645\u200C\u0632\u0645\u0627\u0646 \u0628\u0631\u0631\u0633\u06CC \u06A9\u0646\u06CC\u062F."
  };
}
export {
  computeMcNemarTest,
  computeWelchTTest,
  holmBonferroniAdjust,
  runStatisticalInference
};
