import { SeededRandom } from "./prng.js";
import {
  SCHEMA_VERSION
} from "./schema.js";
function jacobiEigen(matrix, maxIter = 80) {
  const n = matrix.length;
  const A = matrix.map((r) => [...r]);
  const V = Array.from(
    { length: n },
    (_, i) => Array.from({ length: n }, (__, j) => i === j ? 1 : 0)
  );
  for (let iter = 0; iter < maxIter; iter++) {
    let maxVal = 0;
    let p = 0;
    let q = 1;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const abs = Math.abs(A[i][j]);
        if (abs > maxVal) {
          maxVal = abs;
          p = i;
          q = j;
        }
      }
    }
    if (maxVal < 1e-10) break;
    const app = A[p][p];
    const aqq = A[q][q];
    const apq = A[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;
    A[p][p] = app - t * apq;
    A[q][q] = aqq + t * apq;
    A[p][q] = 0;
    A[q][p] = 0;
    for (let r = 0; r < n; r++) {
      if (r !== p && r !== q) {
        const arp = A[r][p];
        const arq = A[r][q];
        A[r][p] = c * arp - s * arq;
        A[p][r] = A[r][p];
        A[r][q] = s * arp + c * arq;
        A[q][r] = A[r][q];
      }
    }
    for (let r = 0; r < n; r++) {
      const vrp = V[r][p];
      const vrq = V[r][q];
      V[r][p] = c * vrp - s * vrq;
      V[r][q] = s * vrp + c * vrq;
    }
  }
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => A[b][b] - A[a][a]);
  const eigenvalues = order.map((idx) => Math.max(0, A[idx][idx]));
  const eigenvectors = Array.from(
    { length: n },
    (_, r) => order.map((idx) => V[r][idx])
  );
  return { eigenvalues, eigenvectors };
}
function computePCA(vectors, nComponents = 3) {
  const n = vectors.length;
  const d = vectors[0]?.length ?? 1;
  const mean = new Array(d).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) mean[j] += vectors[i][j];
  }
  for (let j = 0; j < d; j++) mean[j] /= Math.max(1, n);
  const centered = vectors.map((v) => v.map((x, j) => x - mean[j]));
  const cov = Array.from({ length: d }, () => new Array(d).fill(0));
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < d; a++) {
      for (let b = a; b < d; b++) {
        cov[a][b] += centered[i][a] * centered[i][b];
      }
    }
  }
  const denom = Math.max(1, n - 1);
  for (let a = 0; a < d; a++) {
    for (let b = a; b < d; b++) {
      cov[a][b] /= denom;
      cov[b][a] = cov[a][b];
    }
  }
  const { eigenvalues, eigenvectors } = jacobiEigen(cov);
  const totalVar = eigenvalues.reduce((s, v) => s + v, 0) || 1;
  const k = Math.min(nComponents, d);
  const components = [];
  for (let c = 0; c < nComponents; c++) {
    if (c < d) {
      components.push(eigenvectors.map((row) => row[c]));
    } else {
      components.push(new Array(d).fill(0));
    }
  }
  const explainedVarianceRatio = Array.from(
    { length: nComponents },
    (_, c) => c < k ? eigenvalues[c] / totalVar : 0
  );
  const projected = centered.map((row) => {
    const out = new Array(nComponents).fill(0);
    for (let c = 0; c < k; c++) {
      let dot = 0;
      for (let j = 0; j < d; j++) dot += row[j] * components[c][j];
      out[c] = dot;
    }
    return out;
  });
  return { projected, explainedVarianceRatio, components, mean };
}
function computeLinearCKA(X, Y) {
  const n = Math.min(X.length, Y.length);
  if (n < 3) return 1;
  const d1 = X[0].length;
  const d2 = Y[0].length;
  const meanX = new Array(d1).fill(0);
  const meanY = new Array(d2).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d1; j++) meanX[j] += X[i][j];
    for (let j = 0; j < d2; j++) meanY[j] += Y[i][j];
  }
  for (let j = 0; j < d1; j++) meanX[j] /= n;
  for (let j = 0; j < d2; j++) meanY[j] /= n;
  const Xc = X.slice(0, n).map((r) => r.map((v, j) => v - meanX[j]));
  const Yc = Y.slice(0, n).map((r) => r.map((v, j) => v - meanY[j]));
  let num = 0;
  for (let a = 0; a < d2; a++) {
    for (let b = 0; b < d1; b++) {
      let dot = 0;
      for (let i = 0; i < n; i++) dot += Yc[i][a] * Xc[i][b];
      num += dot * dot;
    }
  }
  let normX = 0;
  for (let a = 0; a < d1; a++) {
    for (let b = 0; b < d1; b++) {
      let dot = 0;
      for (let i = 0; i < n; i++) dot += Xc[i][a] * Xc[i][b];
      normX += dot * dot;
    }
  }
  let normY = 0;
  for (let a = 0; a < d2; a++) {
    for (let b = 0; b < d2; b++) {
      let dot = 0;
      for (let i = 0; i < n; i++) dot += Yc[i][a] * Yc[i][b];
      normY += dot * dot;
    }
  }
  const denom = Math.sqrt(normX * normY);
  return denom > 1e-12 ? Math.max(0, Math.min(1, num / denom)) : 0;
}
function computeRbfMmdSquared(A, B, gamma = 0.5) {
  const n = Math.min(A.length, 140);
  const m = Math.min(B.length, 140);
  if (n < 2 || m < 2) return 0;
  const k = (u, v) => {
    let sq = 0;
    const len = Math.min(u.length, v.length);
    for (let i = 0; i < len; i++) {
      const diff = u[i] - v[i];
      sq += diff * diff;
    }
    return Math.exp(-gamma * sq);
  };
  let sumAA = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) sumAA += 2 * k(A[i], A[j]);
  }
  const termAA = sumAA / (n * (n - 1));
  let sumBB = 0;
  for (let i = 0; i < m; i++) {
    for (let j = i + 1; j < m; j++) sumBB += 2 * k(B[i], B[j]);
  }
  const termBB = sumBB / (m * (m - 1));
  let sumAB = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) sumAB += k(A[i], B[j]);
  }
  const termAB = 2 * sumAB / (n * m);
  return Math.max(0, termAA + termBB - termAB);
}
function centroid(vectors) {
  const n = vectors.length;
  const d = vectors[0]?.length ?? 1;
  const c = new Array(d).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) c[j] += vectors[i][j];
  }
  for (let j = 0; j < d; j++) c[j] /= Math.max(1, n);
  return c;
}
function euclidean(a, b) {
  let s = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s);
}
function cosineSim(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const den = Math.sqrt(na * nb);
  return den > 1e-12 ? dot / den : 0;
}
function computeDomainSeparabilityAuc(idVecs, oodVecs) {
  const cId = centroid(idVecs);
  const cOod = centroid(oodVecs);
  const dir = cOod.map((v, j) => v - cId[j]);
  const norm = Math.sqrt(dir.reduce((s, v) => s + v * v, 0)) || 1;
  const unit = dir.map((v) => v / norm);
  const scoreId = idVecs.map((v) => v.reduce((s, x, j) => s + x * (unit[j] ?? 0), 0));
  const scoreOod = oodVecs.map((v) => v.reduce((s, x, j) => s + x * (unit[j] ?? 0), 0));
  let wins = 0;
  const total = scoreId.length * scoreOod.length;
  if (total === 0) return 0.5;
  for (const sO of scoreOod) {
    for (const sI of scoreId) {
      if (sO > sI) wins += 1;
      else if (sO === sI) wins += 0.5;
    }
  }
  const auc = wins / total;
  return Math.max(auc, 1 - auc);
}
function computeSilhouette(vectors, labels) {
  const n = Math.min(vectors.length, 100);
  if (n < 4) return 0;
  let total = 0;
  let valid = 0;
  for (let i = 0; i < n; i++) {
    let aSum = 0;
    let aCount = 0;
    let bSum = 0;
    let bCount = 0;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const dist = euclidean(vectors[i], vectors[j]);
      if (labels[i] === labels[j]) {
        aSum += dist;
        aCount++;
      } else {
        bSum += dist;
        bCount++;
      }
    }
    if (aCount > 0 && bCount > 0) {
      const a = aSum / aCount;
      const b = bSum / bCount;
      total += (b - a) / Math.max(a, b, 1e-9);
      valid++;
    }
  }
  return valid > 0 ? total / valid : 0;
}
function computeNonlinearEmbedding2D(vectors, method, pcaInit, seed) {
  const n = vectors.length;
  const coords = pcaInit.map((p) => [p[0] * 0.4, p[1] * 0.4]);
  if (n < 4) return coords;
  const rng = new SeededRandom(seed);
  const distSq = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      let s = 0;
      for (let d = 0; d < vectors[i].length; d++) {
        const diff = vectors[i][d] - vectors[j][d];
        s += diff * diff;
      }
      distSq[i][j] = s;
      distSq[j][i] = s;
    }
  }
  const iters = method === "tsne" ? 70 : 60;
  const kNeighbors = Math.min(10, Math.max(2, Math.floor(n / 12)));
  const lr = method === "tsne" ? 0.14 : 0.09;
  const attrWeights = Array.from({ length: n }, () => new Array());
  for (let i = 0; i < n; i++) {
    const neighbors = Array.from({ length: n }, (_, j) => ({ j, d: distSq[i][j] })).filter((x) => x.j !== i).sort((a, b) => a.d - b.d).slice(0, kNeighbors);
    const sigma = Math.max(1e-4, neighbors[neighbors.length - 1]?.d ?? 1);
    for (const nb of neighbors) {
      const w = Math.exp(-nb.d / (sigma * (method === "tsne" ? 1 : 1.5)));
      attrWeights[i].push({ j: nb.j, w });
    }
  }
  for (let it = 0; it < iters; it++) {
    const forces = Array.from({ length: n }, () => [0, 0]);
    for (let i = 0; i < n; i++) {
      for (const { j, w } of attrWeights[i]) {
        const dx = coords[j][0] - coords[i][0];
        const dy = coords[j][1] - coords[i][1];
        const d2 = dx * dx + dy * dy + 1e-4;
        const factor = method === "tsne" ? w / (1 + d2) : w * 0.7;
        forces[i][0] += dx * factor;
        forces[i][1] += dy * factor;
      }
      for (let s = 0; s < 12; s++) {
        const j = rng.int(0, n - 1);
        if (j === i) continue;
        const dx = coords[i][0] - coords[j][0];
        const dy = coords[i][1] - coords[j][1];
        const d2 = dx * dx + dy * dy + 0.04;
        const rep = method === "tsne" ? 0.28 / (d2 * (1 + d2)) : 0.18 / d2;
        forces[i][0] += dx * rep;
        forces[i][1] += dy * rep;
      }
    }
    for (let i = 0; i < n; i++) {
      coords[i][0] += Math.max(-0.4, Math.min(0.4, forces[i][0] * lr));
      coords[i][1] += Math.max(-0.4, Math.min(0.4, forces[i][1] * lr));
    }
  }
  return coords;
}
function runRepresentationAnalysis(idSamples, oodSamples, idPreds, oodPreds, cfSamples, cfPreds, method = "pca", seed = 42) {
  const cap = 120;
  const idSub = idSamples.slice(0, cap);
  const oodSub = oodSamples.slice(0, cap);
  const cfSub = cfSamples.slice(0, Math.min(36, cfSamples.length));
  const idH1 = idPreds.slice(0, cap).map((p) => p.hiddenLayer1);
  const oodH1 = oodPreds.slice(0, cap).map((p) => p.hiddenLayer1);
  const idH2 = idPreds.slice(0, cap).map((p) => p.hiddenLayer2);
  const oodH2 = oodPreds.slice(0, cap).map((p) => p.hiddenLayer2);
  const cfH1 = cfPreds.slice(0, cfSub.length).map((p) => p.hiddenLayer1);
  const combinedH1 = [...idH1, ...oodH1, ...cfH1];
  const pca = computePCA(combinedH1, 3);
  let coords2d;
  let computationalNote = "Exact covariance Jacobi PCA over hidden-layer representations.";
  if (method === "tsne") {
    coords2d = computeNonlinearEmbedding2D(combinedH1, "tsne", pca.projected, seed);
    computationalNote = "Seeded pairwise-affinity t-SNE approximation initialized from PCA coordinates (capped at N<=276 points for interactive responsiveness).";
  } else if (method === "umap_knn") {
    coords2d = computeNonlinearEmbedding2D(combinedH1, "umap_knn", pca.projected, seed);
    computationalNote = "Seeded k-NN fuzzy graph force-directed embedding (UMAP-style local neighborhood layout).";
  } else {
    coords2d = pca.projected.map((p) => [p[0], p[1]]);
  }
  const points = [];
  const pushPoints = (count, offset, domain, preds) => {
    for (let i = 0; i < count; i++) {
      const idx = offset + i;
      const p3 = pca.projected[idx] ?? [0, 0, 0];
      const p2 = coords2d[idx] ?? [0, 0];
      points.push({
        index: i,
        domain,
        label: preds[i]?.yTrue ?? 0,
        correct: preds[i]?.correct ?? true,
        coords3d: [p3[0] ?? 0, p3[1] ?? 0, p3[2] ?? 0],
        coords2d: [p2[0] ?? 0, p2[1] ?? 0]
      });
    }
  };
  pushPoints(idH1.length, 0, "id", idPreds);
  pushPoints(oodH1.length, idH1.length, "ood", oodPreds);
  pushPoints(cfH1.length, idH1.length + oodH1.length, "counterfactual", cfPreds);
  const cIdH1 = centroid(idH1);
  const cOodH1 = centroid(oodH1);
  const centroidDriftL2 = euclidean(cIdH1, cOodH1);
  let cosSum = 0;
  const pairN = Math.min(idH1.length, oodH1.length);
  for (let i = 0; i < pairN; i++) cosSum += cosineSim(idH1[i], oodH1[i]);
  const cosineSimilarityMean = cosSum / Math.max(1, pairN);
  const ckaInputVsHidden = computeLinearCKA(idSub, idH1);
  const mmdSquaredIdVsOod = computeRbfMmdSquared(idH1, oodH1);
  const domainSeparabilityAuc = computeDomainSeparabilityAuc(idH1, oodH1);
  const idLabels = idPreds.slice(0, idH1.length).map((p) => p.yTrue >= 0.5 ? 1 : 0);
  const oodLabels = oodPreds.slice(0, oodH1.length).map((p) => p.yTrue >= 0.5 ? 1 : 0);
  const silhouetteId = computeSilhouette(idH1, idLabels);
  const silhouetteOod = computeSilhouette(oodH1, oodLabels);
  const layerComparisons = [
    {
      layerName: "Input Space (X)",
      ckaSimilarity: computeLinearCKA(idSub, oodSub),
      mmdSquared: computeRbfMmdSquared(idSub, oodSub),
      centroidDriftL2: euclidean(centroid(idSub), centroid(oodSub)),
      domainSeparabilityAuc: computeDomainSeparabilityAuc(idSub, oodSub)
    },
    {
      layerName: "Hidden Layer 1 (H1)",
      ckaSimilarity: computeLinearCKA(idH1, oodH1),
      mmdSquared: mmdSquaredIdVsOod,
      centroidDriftL2,
      domainSeparabilityAuc
    },
    {
      layerName: "Hidden Layer 2 (H2)",
      ckaSimilarity: computeLinearCKA(idH2, oodH2),
      mmdSquared: computeRbfMmdSquared(idH2, oodH2),
      centroidDriftL2: euclidean(centroid(idH2), centroid(oodH2)),
      domainSeparabilityAuc: computeDomainSeparabilityAuc(idH2, oodH2)
    }
  ];
  return {
    schemaVersion: SCHEMA_VERSION,
    method,
    seed,
    points,
    pcaExplainedVariance: [
      pca.explainedVarianceRatio[0] ?? 0,
      pca.explainedVarianceRatio[1] ?? 0,
      pca.explainedVarianceRatio[2] ?? 0
    ],
    cosineSimilarityMean,
    ckaInputVsHidden,
    mmdSquaredIdVsOod,
    centroidDriftL2,
    silhouetteId,
    silhouetteOod,
    domainSeparabilityAuc,
    layerComparisons,
    computationalNote
  };
}
export {
  computeLinearCKA,
  computePCA,
  computeRbfMmdSquared,
  jacobiEigen,
  runRepresentationAnalysis
};
