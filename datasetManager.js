import { SeededRandom } from "./prng.js";
import {
  SCHEMA_VERSION
} from "./schema.js";
function getBuiltinSyntheticDatasets(seed = 42) {
  return [
    generateSpuriousManifoldDataset(seed),
    generateTwoMoonsDomainDataset(seed),
    generateGaussianCovariateDataset(seed),
    generateCalibrationRegressionDataset(seed)
  ];
}
function generateSpuriousManifoldDataset(seed = 42, n = 420) {
  const rng = new SeededRandom(seed);
  const samples = [];
  const targets = [];
  const groups = [];
  for (let i = 0; i < n; i++) {
    const y = i < n / 2 ? 0 : 1;
    const sign = y === 1 ? 1 : -1;
    const x0 = rng.normal(sign * 1.05, 0.72);
    const x1 = rng.normal(sign * 0.85, 0.75);
    const isConflicting = rng.next() < 0.14;
    const spuriousSign = isConflicting ? -sign : sign;
    const x2 = rng.normal(spuriousSign * 1.75, 0.42);
    const x3 = rng.normal(0, 1);
    const x4 = 0.45 * x0 * x1 + rng.normal(0, 0.35);
    samples.push([x0, x1, x2, x3, x4]);
    targets.push(y);
    groups.push(isConflicting ? 1 : 0);
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    id: "syn-spurious-manifold-v1",
    name: "Spurious Background Manifold (Synthetic)",
    nameFa: "\u0645\u0646\u06CC\u0641\u0648\u0644\u062F \u0647\u0645\u0628\u0633\u062A\u06AF\u06CC \u06A9\u0627\u0630\u0628 \u067E\u0633\u200C\u0632\u0645\u06CC\u0646\u0647 (\u0645\u0635\u0646\u0648\u0639\u06CC)",
    source: "synthetic",
    isSynthetic: true,
    license: "CC0-1.0 (Generated In-Browser)",
    taskType: "classification",
    featureNames: [
      "causal_signal_a",
      "causal_signal_b",
      "spurious_bg_cue",
      "nuisance_noise",
      "nonlinear_cross"
    ],
    targetName: "class_label",
    spuriousFeatureIndex: 2,
    groupFeatureIndex: 2,
    samples,
    targets,
    groups,
    domainLabels: ["Majority Aligned (G0)", "Minority Conflicting (G1)"],
    missingAudit: {
      totalCells: n * 5,
      missingCells: 0,
      rowsWithMissing: 0,
      droppedRows: 0,
      imputedCells: 0,
      strategy: "impute_mean"
    },
    description: "Synthetic 5D binary classification manifold with two causal features and one high-SNR spurious background cue (86% aligned, 14% conflicting).",
    descriptionFa: "\u0645\u0646\u06CC\u0641\u0648\u0644\u062F \u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC \u062F\u0648\u062F\u0648\u06CC\u06CC \u06F5\u0628\u0639\u062F\u06CC \u0645\u0635\u0646\u0648\u0639\u06CC \u0634\u0627\u0645\u0644 \u062F\u0648 \u0648\u06CC\u0698\u06AF\u06CC \u0639\u0644\u0651\u06CC \u0648 \u06CC\u06A9 \u0646\u0634\u0627\u0646\u0647 \u067E\u0633\u200C\u0632\u0645\u06CC\u0646\u0647 \u06A9\u0627\u0630\u0628 \u0628\u0627 \u0646\u0633\u0628\u062A \u0633\u06CC\u06AF\u0646\u0627\u0644 \u0628\u0627\u0644\u0627 (\u06F8\u06F6\u066A \u0647\u0645\u200C\u0633\u0648 \u0648 \u06F1\u06F4\u066A \u0645\u062A\u0639\u0627\u0631\u0636)."
  };
}
function generateTwoMoonsDomainDataset(seed = 42, n = 400) {
  const rng = new SeededRandom(seed + 101);
  const samples = [];
  const targets = [];
  const groups = [];
  for (let i = 0; i < n; i++) {
    const y = i % 2;
    const angle = rng.uniform(0, Math.PI);
    const rNoise = rng.normal(0, 0.14);
    const x0 = y === 0 ? Math.cos(angle) + rNoise : 1 - Math.cos(angle) + rNoise;
    const x1 = y === 0 ? Math.sin(angle) + rNoise : 1 - Math.sin(angle) - 0.5 + rNoise;
    const x2 = rng.normal(y === 1 ? 0.55 : -0.55, 0.85);
    const x3 = rng.normal(0, 0.9);
    samples.push([x0, x1, x2, x3]);
    targets.push(y);
    groups.push(angle > Math.PI * 0.65 ? 1 : 0);
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    id: "syn-two-moons-v1",
    name: "Nonlinear Interleaving Moons (Synthetic)",
    nameFa: "\u0647\u0644\u0627\u0644\u200C\u0647\u0627\u06CC \u063A\u06CC\u0631\u062E\u0637\u06CC \u062F\u0631\u0647\u0645\u200C\u062A\u0646\u06CC\u062F\u0647 (\u0645\u0635\u0646\u0648\u0639\u06CC)",
    source: "synthetic",
    isSynthetic: true,
    license: "CC0-1.0 (Generated In-Browser)",
    taskType: "classification",
    featureNames: ["moon_x", "moon_y", "auxiliary_cue", "orthogonal_noise"],
    targetName: "moon_class",
    spuriousFeatureIndex: 2,
    samples,
    targets,
    groups,
    domainLabels: ["Core Arc (G0)", "Boundary Tail (G1)"],
    missingAudit: {
      totalCells: n * 4,
      missingCells: 0,
      rowsWithMissing: 0,
      droppedRows: 0,
      imputedCells: 0,
      strategy: "impute_mean"
    },
    description: "Synthetic 4D non-linearly separable interleaving moons for evaluating curved decision boundary drift and representation geometry.",
    descriptionFa: "\u062F\u0627\u062F\u0647 \u0645\u0635\u0646\u0648\u0639\u06CC \u06F4\u0628\u0639\u062F\u06CC \u0647\u0644\u0627\u0644\u200C\u0647\u0627\u06CC \u063A\u06CC\u0631\u062E\u0637\u06CC \u0628\u0631\u0627\u06CC \u0627\u0631\u0632\u06CC\u0627\u0628\u06CC \u0631\u0627\u0646\u0634 \u0645\u0631\u0632 \u062A\u0635\u0645\u06CC\u0645 \u062E\u0645\u06CC\u062F\u0647 \u0648 \u0647\u0646\u062F\u0633\u0647 \u0628\u0627\u0632\u0646\u0645\u0627\u06CC\u06CC."
  };
}
function generateGaussianCovariateDataset(seed = 42, n = 450) {
  const rng = new SeededRandom(seed + 202);
  const samples = [];
  const targets = [];
  const groups = [];
  for (let i = 0; i < n; i++) {
    const y = i < n / 2 ? 0 : 1;
    const dir = y === 1 ? 1 : -1;
    const x0 = rng.normal(dir * 0.95, 0.8);
    const x1 = rng.normal(dir * 0.75, 0.9);
    const x2 = rng.normal(dir * 0.55, 1);
    const isAltGroup = rng.next() < 0.25;
    const x3 = rng.normal(isAltGroup ? -dir * 1.1 : dir * 1.1, 0.55);
    const x4 = rng.normal(0, 1);
    const x5 = 0.5 * x0 - 0.3 * x1 + rng.normal(0, 0.4);
    samples.push([x0, x1, x2, x3, x4, x5]);
    targets.push(y);
    groups.push(isAltGroup ? 1 : 0);
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    id: "syn-gaussian-6d-v1",
    name: "Anisotropic Gaussian 6D Manifold (Synthetic)",
    nameFa: "\u0645\u0646\u06CC\u0641\u0648\u0644\u062F \u06AF\u0627\u0648\u0633\u06CC \u0646\u0627\u0647\u0645\u0633\u0627\u0646\u200C\u06AF\u0631\u062F \u06F6\u0628\u0639\u062F\u06CC (\u0645\u0635\u0646\u0648\u0639\u06CC)",
    source: "synthetic",
    isSynthetic: true,
    license: "CC0-1.0 (Generated In-Browser)",
    taskType: "classification",
    featureNames: ["latent_z1", "latent_z2", "latent_z3", "domain_style", "ambient_noise", "correlated_proj"],
    targetName: "state_label",
    spuriousFeatureIndex: 3,
    samples,
    targets,
    groups,
    domainLabels: ["Primary Subspace (G0)", "Inverted Style (G1)"],
    missingAudit: {
      totalCells: n * 6,
      missingCells: 0,
      rowsWithMissing: 0,
      droppedRows: 0,
      imputedCells: 0,
      strategy: "impute_mean"
    },
    description: "Synthetic 6D anisotropic Gaussian manifold designed for PCA/CKA/MMD representation drift and calibration testing.",
    descriptionFa: "\u0645\u0646\u06CC\u0641\u0648\u0644\u062F \u06AF\u0627\u0648\u0633\u06CC \u06F6\u0628\u0639\u062F\u06CC \u0645\u0635\u0646\u0648\u0639\u06CC \u0628\u0631\u0627\u06CC \u0622\u0632\u0645\u0648\u0646 \u0631\u0627\u0646\u0634 \u0628\u0627\u0632\u0646\u0645\u0627\u06CC\u06CC PCA/CKA/MMD \u0648 \u0628\u0631\u0631\u0633\u06CC \u06A9\u0627\u0644\u06CC\u0628\u0631\u0627\u0633\u06CC\u0648\u0646."
  };
}
function generateCalibrationRegressionDataset(seed = 42, n = 360) {
  const rng = new SeededRandom(seed + 303);
  const samples = [];
  const targets = [];
  const groups = [];
  for (let i = 0; i < n; i++) {
    const x0 = rng.normal(0, 1);
    const x1 = rng.normal(0, 1);
    const x2 = rng.normal(0.3 * x0, 0.8);
    const x3 = rng.normal(0, 1);
    const y = 1.6 * x0 - 0.9 * x1 + 0.45 * Math.sin(x0 * 1.5) + rng.normal(0, 0.25);
    samples.push([x0, x1, x2, x3]);
    targets.push(y);
    groups.push(Math.abs(x0) > 1.2 ? 1 : 0);
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    id: "syn-regression-extrap-v1",
    name: "Nonlinear Extrapolation Regression (Synthetic)",
    nameFa: "\u0631\u06AF\u0631\u0633\u06CC\u0648\u0646 \u0628\u0631\u0648\u0646\u200C\u06CC\u0627\u0628\u06CC \u063A\u06CC\u0631\u062E\u0637\u06CC (\u0645\u0635\u0646\u0648\u0639\u06CC)",
    source: "synthetic",
    isSynthetic: true,
    license: "CC0-1.0 (Generated In-Browser)",
    taskType: "regression",
    featureNames: ["primary_driver", "secondary_driver", "collinear_proxy", "residual_noise"],
    targetName: "continuous_response",
    spuriousFeatureIndex: 2,
    samples,
    targets,
    groups,
    domainLabels: ["Central Support (G0)", "Tail Support (G1)"],
    missingAudit: {
      totalCells: n * 4,
      missingCells: 0,
      rowsWithMissing: 0,
      droppedRows: 0,
      imputedCells: 0,
      strategy: "impute_mean"
    },
    description: "Synthetic 4D continuous regression benchmark testing linear vs. nonlinear extrapolation error under covariate and noise shifts.",
    descriptionFa: "\u0645\u0639\u06CC\u0627\u0631 \u0631\u06AF\u0631\u0633\u06CC\u0648\u0646 \u067E\u06CC\u0648\u0633\u062A\u0647 \u06F4\u0628\u0639\u062F\u06CC \u0645\u0635\u0646\u0648\u0639\u06CC \u0628\u0631\u0627\u06CC \u0633\u0646\u062C\u0634 \u062E\u0637\u0627\u06CC \u0628\u0631\u0648\u0646\u200C\u06CC\u0627\u0628\u06CC \u062A\u062D\u062A \u062A\u063A\u06CC\u06CC\u0631 \u0647\u0645\u200C\u0645\u062A\u063A\u06CC\u0631 \u0648 \u0646\u0648\u06CC\u0632."
  };
}
function isMissingToken(raw) {
  if (raw === null || raw === void 0) return true;
  if (typeof raw === "number") return !Number.isFinite(raw);
  const s = String(raw).trim().toLowerCase();
  return s === "" || s === "na" || s === "nan" || s === "null" || s === "none" || s === "?";
}
function parseNumeric(raw) {
  if (isMissingToken(raw)) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}
function buildDatasetFromRawMatrix(id, name, source, featureNames, targetName, rawRows, rawTargets, strategy) {
  const numCols = featureNames.length;
  if (rawRows.length === 0 || numCols === 0) {
    throw new Error("Dataset contains no valid rows or feature columns.");
  }
  let missingCells = 0;
  let rowsWithMissing = 0;
  for (let r = 0; r < rawRows.length; r++) {
    let rowMiss = false;
    for (let c = 0; c < numCols; c++) {
      if (rawRows[r][c] === null) {
        missingCells++;
        rowMiss = true;
      }
    }
    if (rawTargets[r] === null) {
      missingCells++;
      rowMiss = true;
    }
    if (rowMiss) rowsWithMissing++;
  }
  const colMeans = new Array(numCols).fill(0);
  const colCounts = new Array(numCols).fill(0);
  for (let r = 0; r < rawRows.length; r++) {
    for (let c = 0; c < numCols; c++) {
      const val = rawRows[r][c];
      if (val !== null) {
        colMeans[c] += val;
        colCounts[c]++;
      }
    }
  }
  for (let c = 0; c < numCols; c++) {
    colMeans[c] = colCounts[c] > 0 ? colMeans[c] / colCounts[c] : 0;
  }
  const samples = [];
  const targets = [];
  let droppedRows = 0;
  let imputedCells = 0;
  for (let r = 0; r < rawRows.length; r++) {
    const t = rawTargets[r];
    if (t === null) {
      droppedRows++;
      continue;
    }
    const rowHasNull = rawRows[r].some((v) => v === null);
    if (strategy === "drop_rows" && rowHasNull) {
      droppedRows++;
      continue;
    }
    const cleanRow = new Array(numCols);
    for (let c = 0; c < numCols; c++) {
      const v = rawRows[r][c];
      if (v === null) {
        cleanRow[c] = colMeans[c];
        imputedCells++;
      } else {
        cleanRow[c] = v;
      }
    }
    samples.push(cleanRow);
    targets.push(t);
  }
  if (samples.length < 10) {
    throw new Error(
      `Insufficient valid rows after missing-value handling (${samples.length} remaining; need at least 10).`
    );
  }
  const uniqueTargets = new Set(targets);
  const allIntegers = targets.every((v) => Math.abs(v - Math.round(v)) < 1e-9);
  const taskType = allIntegers && uniqueTargets.size <= 2 ? "classification" : "regression";
  let normalizedTargets = targets;
  if (taskType === "classification" && uniqueTargets.size === 2) {
    const sorted = [...uniqueTargets].sort((a, b) => a - b);
    normalizedTargets = targets.map((v) => v === sorted[1] ? 1 : 0);
  }
  const lastIdx = numCols - 1;
  const colVals = samples.map((s) => s[lastIdx]).sort((a, b) => a - b);
  const med = colVals[Math.floor(colVals.length / 2)];
  const groups = samples.map((s) => s[lastIdx] > med ? 1 : 0);
  return {
    schemaVersion: SCHEMA_VERSION,
    id,
    name,
    nameFa: `${name} (\u0648\u0627\u0631\u062F\u0634\u062F\u0647)`,
    source,
    isSynthetic: false,
    license: "User-Provided Dataset",
    taskType,
    featureNames,
    targetName,
    spuriousFeatureIndex: Math.min(lastIdx, numCols - 1),
    samples,
    targets: normalizedTargets,
    groups,
    domainLabels: ["Subgroup G0", "Subgroup G1"],
    missingAudit: {
      totalCells: rawRows.length * (numCols + 1),
      missingCells,
      rowsWithMissing,
      droppedRows,
      imputedCells,
      strategy
    },
    description: `User-imported tabular dataset (${samples.length} samples, ${numCols} features, task: ${taskType}).`,
    descriptionFa: `\u0645\u062C\u0645\u0648\u0639\u0647\u200C\u062F\u0627\u062F\u0647 \u0648\u0627\u0631\u062F\u0634\u062F\u0647 \u062A\u0648\u0633\u0637 \u06A9\u0627\u0631\u0628\u0631 (${samples.length} \u0646\u0645\u0648\u0646\u0647\u060C ${numCols} \u0648\u06CC\u0698\u06AF\u06CC\u060C \u0646\u0648\u0639 \u0645\u0633\u0626\u0644\u0647: ${taskType === "classification" ? "\u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC" : "\u0631\u06AF\u0631\u0633\u06CC\u0648\u0646"}).`
  };
}
function parseCsvDataset(csvText, fileName = "uploaded.csv", strategy = "impute_mean") {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  if (lines.length < 11) {
    throw new Error("CSV must contain a header and at least 10 data rows.");
  }
  const firstTokens = lines[0].split(",").map((s) => s.trim());
  const hasHeader = firstTokens.some((tok) => parseNumeric(tok) === null && !isMissingToken(tok));
  const dataLines = hasHeader ? lines.slice(1) : lines;
  const numColsTotal = firstTokens.length;
  if (numColsTotal < 2) {
    throw new Error("CSV must contain at least 1 feature column and 1 target column.");
  }
  const headers = hasHeader ? firstTokens : Array.from({ length: numColsTotal }, (_, i) => i === numColsTotal - 1 ? "target" : `f_${i}`);
  const featureNames = headers.slice(0, numColsTotal - 1);
  const targetName = headers[numColsTotal - 1];
  const rawRows = [];
  const rawTargets = [];
  for (const line of dataLines) {
    const parts = line.split(",");
    if (parts.length !== numColsTotal) continue;
    const feats = new Array(numColsTotal - 1);
    for (let c = 0; c < numColsTotal - 1; c++) {
      feats[c] = parseNumeric(parts[c]);
    }
    rawRows.push(feats);
    rawTargets.push(parseNumeric(parts[numColsTotal - 1]));
  }
  return buildDatasetFromRawMatrix(
    `usr-csv-${Date.now()}`,
    fileName,
    "uploaded_csv",
    featureNames,
    targetName,
    rawRows,
    rawTargets,
    strategy
  );
}
function parseJsonOrJsonlDataset(text, fileName = "uploaded.json", strategy = "impute_mean") {
  const trimmed = text.trim();
  let parsed;
  let isJsonl = false;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) throw new Error("Empty JSON/JSONL payload.");
    parsed = lines.map((l) => JSON.parse(l));
    isJsonl = true;
  }
  if (parsed && !Array.isArray(parsed) && typeof parsed === "object" && "features" in parsed && "targets" in parsed) {
    const obj = parsed;
    if (!Array.isArray(obj.features) || !Array.isArray(obj.targets) || obj.features.length === 0) {
      throw new Error("JSON matrix format requires non-empty features[][] and targets[] arrays.");
    }
    const dim = obj.features[0].length;
    const featureNames = obj.featureNames && obj.featureNames.length === dim ? obj.featureNames : Array.from({ length: dim }, (_, i) => `f_${i}`);
    const rawRows = obj.features.map((row) => row.map((v) => parseNumeric(v)));
    const rawTargets = obj.targets.map((v) => parseNumeric(v));
    return buildDatasetFromRawMatrix(
      `usr-json-${Date.now()}`,
      fileName,
      isJsonl ? "uploaded_jsonl" : "uploaded_json",
      featureNames,
      obj.targetName ?? "target",
      rawRows,
      rawTargets,
      strategy
    );
  }
  if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === "object" && parsed[0] !== null) {
    const records = parsed;
    const keys = Object.keys(records[0]);
    if (keys.length < 2) {
      throw new Error("JSON object records require at least 2 keys (features + target).");
    }
    const targetCandidates = ["target", "label", "y", "class"];
    const targetKey = keys.find((k) => targetCandidates.includes(k.toLowerCase())) ?? keys[keys.length - 1];
    const featureKeys = keys.filter((k) => k !== targetKey);
    const rawRows = records.map((rec) => featureKeys.map((k) => parseNumeric(rec[k])));
    const rawTargets = records.map((rec) => parseNumeric(rec[targetKey]));
    return buildDatasetFromRawMatrix(
      `usr-json-${Date.now()}`,
      fileName,
      isJsonl ? "uploaded_jsonl" : "uploaded_json",
      featureKeys,
      targetKey,
      rawRows,
      rawTargets,
      strategy
    );
  }
  throw new Error("Unsupported JSON/JSONL schema. Expected array of objects or {features, targets}.");
}
function parseNpyDataset(buffer, fileName = "uploaded.npy", strategy = "impute_mean") {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 10 || bytes[0] !== 147 || bytes[1] !== 78 || bytes[2] !== 85 || bytes[3] !== 77 || bytes[4] !== 80 || bytes[5] !== 89) {
    throw new Error("Invalid .npy magic header.");
  }
  const major = bytes[6];
  const view = new DataView(buffer);
  const headerLen = major === 1 ? view.getUint16(8, true) : view.getUint32(8, true);
  const dataOffset = major === 1 ? 10 + headerLen : 12 + headerLen;
  const headerStr = new TextDecoder("latin1").decode(bytes.slice(major === 1 ? 10 : 12, dataOffset));
  const descrMatch = headerStr.match(/'descr':\s*'([^']+)'/);
  const shapeMatch = headerStr.match(/'shape':\s*\((\d+),\s*(\d+)/);
  if (!descrMatch || !shapeMatch) {
    throw new Error("Unsupported .npy header: expected 2D numeric array with descr and shape.");
  }
  const descr = descrMatch[1];
  const rows = Number(shapeMatch[1]);
  const cols = Number(shapeMatch[2]);
  if (cols < 2 || rows < 10) {
    throw new Error("2D .npy matrix must have shape (N >= 10, D >= 2).");
  }
  const littleEndian = descr.startsWith("<") || descr.startsWith("|");
  const dtype = descr.slice(1);
  const rawRows = [];
  const rawTargets = [];
  let offset = dataOffset;
  const readVal = () => {
    let val = NaN;
    if (dtype === "f8") {
      val = view.getFloat64(offset, littleEndian);
      offset += 8;
    } else if (dtype === "f4") {
      val = view.getFloat32(offset, littleEndian);
      offset += 4;
    } else if (dtype === "i4") {
      val = view.getInt32(offset, littleEndian);
      offset += 4;
    } else if (dtype === "i8") {
      val = Number(view.getBigInt64(offset, littleEndian));
      offset += 8;
    } else {
      throw new Error(`Unsupported .npy dtype "${descr}". Supported: <f8, <f4, <i4, <i8.`);
    }
    return val;
  };
  for (let r = 0; r < rows; r++) {
    const feats = [];
    for (let c = 0; c < cols - 1; c++) {
      const v = readVal();
      feats.push(Number.isFinite(v) ? v : null);
    }
    const t = readVal();
    rawRows.push(feats);
    rawTargets.push(Number.isFinite(t) ? t : null);
  }
  const featureNames = Array.from({ length: cols - 1 }, (_, i) => `npy_col_${i}`);
  return buildDatasetFromRawMatrix(
    `usr-npy-${Date.now()}`,
    fileName,
    "uploaded_npy",
    featureNames,
    "npy_target",
    rawRows,
    rawTargets,
    strategy
  );
}
export {
  generateCalibrationRegressionDataset,
  generateGaussianCovariateDataset,
  generateSpuriousManifoldDataset,
  generateTwoMoonsDomainDataset,
  getBuiltinSyntheticDatasets,
  parseCsvDataset,
  parseJsonOrJsonlDataset,
  parseNpyDataset
};
