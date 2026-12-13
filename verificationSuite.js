import { SeededRandom } from "./prng.js";
import { parseCsvDataset, parseJsonOrJsonlDataset } from "./datasetManager.js";
import { computeCalibrationMetrics } from "./evaluationEngine.js";
import {
  computeLinearCKA,
  computePCA,
  computeRbfMmdSquared
} from "./representationAnalyzer.js";
import {
  computeMcNemarTest,
  computeWelchTTest,
  holmBonferroniAdjust
} from "./statisticalEngine.js";
function makePred(yTrue, p1) {
  const yPred = p1 >= 0.5 ? 1 : 0;
  return {
    yTrue,
    yPred,
    probabilities: [1 - p1, p1],
    confidence: Math.max(1 - p1, p1),
    hiddenLayer1: [p1],
    hiddenLayer2: [p1],
    correct: yPred === yTrue,
    error: Math.abs(yTrue - p1)
  };
}
function runVerificationSuite() {
  const results = [];
  const runCase = (id, suite, name, tolerance, fn) => {
    const t0 = performance.now();
    try {
      const out = fn();
      results.push({
        id,
        suite,
        name,
        passed: out.passed,
        expected: out.expected,
        actual: out.actual,
        tolerance,
        durationMs: performance.now() - t0
      });
    } catch (err) {
      results.push({
        id,
        suite,
        name,
        passed: false,
        expected: "No thrown exception",
        actual: err instanceof Error ? err.message : String(err),
        tolerance,
        durationMs: performance.now() - t0
      });
    }
  };
  runCase("T-01", "Metrics", "Exact ECE & Brier Score on Reference Predictions", "\xB11e-6", () => {
    const preds = [
      makePred(1, 0.8),
      makePred(0, 0.8),
      makePred(1, 0.9),
      makePred(1, 0.9)
    ];
    const cal = computeCalibrationMetrics(preds, 10);
    const expectedBrier = (0.2 ** 2 + 0.8 ** 2 + 0.1 ** 2 + 0.1 ** 2) / 4;
    const ok = Math.abs(cal.ece - 0.2) < 1e-6 && Math.abs(cal.brierScore - expectedBrier) < 1e-6;
    return {
      passed: ok,
      expected: `ECE=0.200000, Brier=${expectedBrier.toFixed(6)}`,
      actual: `ECE=${cal.ece.toFixed(6)}, Brier=${cal.brierScore.toFixed(6)}`
    };
  });
  runCase("T-02", "Representation", "Linear CKA Self-Similarity = 1.0 & Orthogonal = 0.0", "\xB11e-6", () => {
    const X = [
      [1, 0],
      [-1, 0],
      [0, 2],
      [0, -2]
    ];
    const YOrth = [
      [0, 1],
      [0, 1],
      [0, -1],
      [0, -1]
    ];
    const selfCka = computeLinearCKA(X, X);
    const orthCka = computeLinearCKA(X, YOrth);
    const ok = Math.abs(selfCka - 1) < 1e-6 && Math.abs(orthCka) < 1e-6;
    return {
      passed: ok,
      expected: "CKA(X,X)=1.000000, CKA(X,Orth)=0.000000",
      actual: `CKA(X,X)=${selfCka.toFixed(6)}, CKA(X,Orth)=${orthCka.toFixed(6)}`
    };
  });
  runCase("T-03", "Representation", "Jacobi PCA Rank-1 Explained Variance Ratio = 1.0", "\xB11e-6", () => {
    const pts = [
      [-2, -2, 0],
      [-1, -1, 0],
      [1, 1, 0],
      [2, 2, 0]
    ];
    const pca = computePCA(pts, 3);
    const r0 = pca.explainedVarianceRatio[0];
    const r1 = pca.explainedVarianceRatio[1];
    const ok = Math.abs(r0 - 1) < 1e-6 && Math.abs(r1) < 1e-6;
    return {
      passed: ok,
      expected: "PC1=1.000000, PC2=0.000000",
      actual: `PC1=${r0.toFixed(6)}, PC2=${r1.toFixed(6)}`
    };
  });
  runCase("T-04", "Representation", "RBF MMD\xB2 Identical vs. Shifted Distributions", "> 0.25 shifted", () => {
    const A = [
      [0, 0],
      [0.2, -0.1],
      [-0.2, 0.1],
      [0.1, 0.2]
    ];
    const B = [
      [3, 3],
      [3.2, 2.9],
      [2.8, 3.1],
      [3.1, 3.2]
    ];
    const mmdSame = computeRbfMmdSquared(A, A, 0.5);
    const mmdShift = computeRbfMmdSquared(A, B, 0.5);
    const ok = mmdSame < 1e-6 && mmdShift > 0.25;
    return {
      passed: ok,
      expected: "MMD\xB2(A,A)\u22480, MMD\xB2(A,B)>0.25",
      actual: `MMD\xB2(A,A)=${mmdSame.toFixed(6)}, MMD\xB2(A,B)=${mmdShift.toFixed(6)}`
    };
  });
  runCase("T-05", "Statistics", "McNemar's Continuity-Corrected Chi-Square Reference", "\xB11e-6", () => {
    const idP = Array.from({ length: 12 }, () => makePred(1, 0.9));
    const oodP = [
      ...Array.from({ length: 10 }, () => makePred(1, 0.1)),
      ...Array.from({ length: 2 }, () => makePred(1, 0.9))
    ];
    const res = computeMcNemarTest(idP, oodP);
    const ok = Math.abs(res.chiSquare - 8.1) < 1e-6 && res.pValue < 0.01;
    return {
      passed: ok,
      expected: "chi\xB2=8.100000, p<0.01",
      actual: `chi\xB2=${res.chiSquare.toFixed(6)}, p=${res.pValue.toFixed(6)}`
    };
  });
  runCase("T-06", "Statistics", "Welch's t-Statistic Reference Calculation", "\xB11e-6", () => {
    const a = [1, 2, 3, 4, 5];
    const b = [4, 5, 6, 7, 8];
    const res = computeWelchTTest(a, b);
    const ok = Math.abs(res.tStatistic - -3) < 1e-6 && Math.abs(res.df - 8) < 1e-6;
    return {
      passed: ok,
      expected: "t=-3.000000, df=8.000000",
      actual: `t=${res.tStatistic.toFixed(6)}, df=${res.df.toFixed(6)}`
    };
  });
  runCase("T-07", "Statistics", "Holm-Bonferroni Step-Down Adjustment", "\xB11e-6", () => {
    const adj = holmBonferroniAdjust([
      { hypothesis: "H1", rawP: 0.01 },
      { hypothesis: "H2", rawP: 0.04 },
      { hypothesis: "H3", rawP: 0.03 }
    ]);
    const ok = Math.abs(adj[0].adjustedP - 0.03) < 1e-6 && Math.abs(adj[2].adjustedP - 0.06) < 1e-6 && Math.abs(adj[1].adjustedP - 0.06) < 1e-6;
    return {
      passed: ok,
      expected: "[0.03, 0.06, 0.06]",
      actual: `[${adj[0].adjustedP.toFixed(2)}, ${adj[1].adjustedP.toFixed(2)}, ${adj[2].adjustedP.toFixed(2)}]`
    };
  });
  runCase("T-08", "Reproducibility", "SeededRandom Deterministic Stream Invariance", "exact", () => {
    const r1 = new SeededRandom(1337);
    const r2 = new SeededRandom(1337);
    const s1 = Array.from({ length: 5 }, () => r1.normal(0, 1));
    const s2 = Array.from({ length: 5 }, () => r2.normal(0, 1));
    const same = s1.every((v, i) => v === s2[i]);
    return {
      passed: same,
      expected: "Exact bit-identical draw sequence",
      actual: same ? "Exact match across 5 Box-Muller draws" : "Mismatch detected"
    };
  });
  runCase("T-09", "Ingestion", "CSV & JSON Parsing with Missing Values (NaN/null/empty)", "exact count", () => {
    const rows = ["a,b,y"];
    for (let i = 0; i < 12; i++) {
      rows.push(`${i === 2 ? "NaN" : i},${i * 2},${i % 2}`);
    }
    const dsImp = parseCsvDataset(rows.join("\n"), "test.csv", "impute_mean");
    const dsDrop = parseCsvDataset(rows.join("\n"), "test.csv", "drop_rows");
    const jsonDs = parseJsonOrJsonlDataset(
      JSON.stringify(
        Array.from({ length: 12 }, (_, i) => ({ x: i, z: i + 1, target: i % 2 }))
      ),
      "test.json"
    );
    const ok = dsImp.samples.length === 12 && dsImp.missingAudit.imputedCells === 1 && dsDrop.samples.length === 11 && dsDrop.missingAudit.droppedRows === 1 && jsonDs.samples.length === 12;
    return {
      passed: ok,
      expected: "impute=12 rows (1 imputed), drop=11 rows (1 dropped), json=12",
      actual: `impute=${dsImp.samples.length} (${dsImp.missingAudit.imputedCells} imputed), drop=${dsDrop.samples.length}, json=${jsonDs.samples.length}`
    };
  });
  return results;
}
export {
  runVerificationSuite
};
