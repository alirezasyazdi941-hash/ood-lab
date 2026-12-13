const DB_NAME = "ood_lab_registry_v1";
const STORE_NAME = "experiments";
const FALLBACK_KEY = "ood_lab_experiments_fallback_v1";
function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "experimentId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
  });
}
async function saveExperimentRecord(record) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      const existing = loadFallbackRecords();
      const filtered = existing.filter((r) => r.experimentId !== record.experimentId);
      filtered.unshift(record);
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(filtered.slice(0, 20)));
    } catch {
    }
  }
}
async function listExperimentRecords() {
  try {
    const db = await openDb();
    const rows = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rows.sort((a, b) => b.timestampIso.localeCompare(a.timestampIso));
  } catch {
    return loadFallbackRecords();
  }
}
async function clearExperimentRecords() {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
  }
  try {
    localStorage.removeItem(FALLBACK_KEY);
  } catch {
  }
}
function loadFallbackRecords() {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}
function exportRecordAsJson(record) {
  return JSON.stringify(record, null, 2);
}
function exportRecordAsCsv(record) {
  const rows = [
    ["section", "metric", "value", "unit_or_notes"],
    ["provenance", "experiment_id", record.experimentId, record.schemaVersion],
    ["provenance", "config_hash", record.configHash, `seed=${record.seed}`],
    ["provenance", "dataset_id", record.datasetId, record.isSynthetic ? "SYNTHETIC" : "EMPIRICAL"],
    ["shift", "shift_type", record.shiftConfig.shiftType, `severity=${record.shiftConfig.severity}`],
    ["evaluation", "id_accuracy", record.evaluation.idMetrics.accuracy.toFixed(6), "proportion"],
    ["evaluation", "ood_accuracy", record.evaluation.oodMetrics.accuracy.toFixed(6), "proportion"],
    ["evaluation", "generalization_gap", record.evaluation.generalizationGap.toFixed(6), "delta"],
    ["evaluation", "worst_group_accuracy", record.evaluation.worstGroupAccuracy.toFixed(6), "proportion"],
    ["evaluation", "id_ece", record.evaluation.idMetrics.ece.toFixed(6), "calibration_error"],
    ["evaluation", "ood_ece", record.evaluation.oodMetrics.ece.toFixed(6), "calibration_error"],
    ["evaluation", "ood_brier", record.evaluation.oodMetrics.brierScore.toFixed(6), "brier_score"],
    ["evaluation", "aurc", record.evaluation.aurc.toFixed(6), "area_under_robustness_curve"],
    ["shortcut", "overall_vulnerability", record.shortcut.overallVulnerabilityScore.toFixed(6), "score_0_1"],
    ["shortcut", "background_sensitivity_drop", record.shortcut.backgroundSensitivityDrop.toFixed(6), "acc_drop"],
    ["counterfactual", "mean_cf_l2", record.counterfactual.meanCounterfactualL2.toFixed(6), "l2_norm"],
    ["counterfactual", "overall_flip_rate", record.counterfactual.overallFlipRate.toFixed(6), "proportion"],
    ["representation", "cka_input_vs_h1", record.representation.ckaInputVsHidden.toFixed(6), "similarity_0_1"],
    ["representation", "mmd_sq_id_vs_ood", record.representation.mmdSquaredIdVsOod.toFixed(6), "rbf_mmd2"],
    ["representation", "domain_separability_auc", record.representation.domainSeparabilityAuc.toFixed(6), "roc_auc"],
    ["statistics", "permutation_p_value", record.statistics.permutationTest.pValue.toFixed(6), "two_sided"],
    ["statistics", "mcnemar_p_value", record.statistics.mcnemarTest.pValue.toFixed(6), "paired_chi2"],
    ["statistics", "welch_t_p_value", record.statistics.welchTTest.pValue.toFixed(6), "unequal_var"],
    ["statistics", "cohens_d", record.statistics.effectSize.cohensD.toFixed(6), record.statistics.effectSize.practicalMagnitude],
    ["statistics", "cliffs_delta", record.statistics.effectSize.cliffsDelta.toFixed(6), "nonparametric"]
  ];
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
}
function exportRecordAsMarkdown(record, lang) {
  const isFa = lang === "fa";
  const dataTag = record.isSynthetic ? isFa ? "\u062F\u0627\u062F\u0647 \u0645\u0635\u0646\u0648\u0639\u06CC \u0634\u0628\u06CC\u0647\u200C\u0633\u0627\u0632\u06CC\u200C\u0634\u062F\u0647 (\u0646\u0647 \u06CC\u0627\u0641\u062A\u0647 \u062A\u062C\u0631\u0628\u06CC \u062F\u0646\u06CC\u0627\u06CC \u0648\u0627\u0642\u0639\u06CC)" : "SYNTHETIC SIMULATED DATA (Not an empirical real-world finding)" : isFa ? "\u062F\u0627\u062F\u0647 \u062A\u062C\u0631\u0628\u06CC \u0648\u0627\u0631\u062F\u0634\u062F\u0647 \u062A\u0648\u0633\u0637 \u067E\u0698\u0648\u0647\u0634\u06AF\u0631" : "USER-IMPORTED EMPIRICAL DATASET";
  return `# ${isFa ? "\u06AF\u0632\u0627\u0631\u0634 \u067E\u0698\u0648\u0647\u0634\u06CC OOD-Lab" : "OOD-Lab Scientific Diagnostic Report"}

- **${isFa ? "\u0634\u0646\u0627\u0633\u0647 \u0622\u0632\u0645\u0627\u06CC\u0634" : "Experiment ID"}**: \`${record.experimentId}\`
- **${isFa ? "\u0646\u0633\u062E\u0647 \u0637\u0631\u062D\u0648\u0627\u0631\u0647" : "Schema Version"}**: \`${record.schemaVersion}\`
- **${isFa ? "\u0647\u0634 \u067E\u06CC\u06A9\u0631\u0628\u0646\u062F\u06CC" : "Config Hash"}**: \`${record.configHash}\`
- **${isFa ? "\u062A\u0627\u0631\u06CC\u062E \u062B\u0628\u062A" : "Timestamp"}**: ${record.timestampIso}
- **${isFa ? "\u0645\u0627\u0647\u06CC\u062A \u062F\u0627\u062F\u0647" : "Data Provenance"}**: ${dataTag}

## 1. ${isFa ? "\u067E\u0631\u0633\u0634 \u067E\u0698\u0648\u0647\u0634 \u0648 \u0641\u0631\u0636\u06CC\u0647" : "Research Question & Hypothesis"}
${record.hypothesis}

## 2. ${isFa ? "\u062A\u0648\u0635\u06CC\u0641 \u0645\u062C\u0645\u0648\u0639\u0647\u200C\u062F\u0627\u062F\u0647" : "Dataset Description"}
- **Dataset**: ${record.datasetName} (\`${record.datasetId}\`)
- **ID Samples**: ${record.evaluation.idMetrics.sampleCount} | **OOD Samples**: ${record.evaluation.oodMetrics.sampleCount}

## 3. ${isFa ? "\u067E\u06CC\u06A9\u0631\u0628\u0646\u062F\u06CC \u0622\u0632\u0645\u0627\u06CC\u0634 \u0648 \u0645\u062F\u0644" : "Experimental Configuration"}
- **Shift Regime**: \`${record.shiftConfig.shiftType}\` (severity = ${record.shiftConfig.severity.toFixed(2)})
- **Model**: \`${record.modelConfig.kind}\` (lr=${record.modelConfig.learningRate}, epochs=${record.modelConfig.epochs}, seed=${record.seed})
- **Normalization**: \`${record.transformConfig.normalization}\`

## 4. ${isFa ? "\u0631\u0648\u0634\u200C\u0634\u0646\u0627\u0633\u06CC \u0648 \u062E\u0637 \u067E\u0627\u06CC\u0647" : "Methodology & Baseline Definition"}
- Baseline is evaluated on the held-out In-Distribution (ID) split prior to applying shift perturbations.
- Statistical inference pairs permutation resampling (${record.statistics.permutationResamples} resamples), bootstrap CIs (${record.statistics.bootstrapResamples} resamples), paired McNemar's test, Welch's t-test, and Holm-Bonferroni correction.

## 5. ${isFa ? "\u0646\u062A\u0627\u06CC\u062C \u06A9\u0645\u06CC" : "Quantitative Results"}
| Metric | ID | OOD | Gap / Summary |
|---|---:|---:|---:|
| Accuracy / R\xB2 | ${(record.evaluation.idMetrics.accuracy * 100).toFixed(2)}% | ${(record.evaluation.oodMetrics.accuracy * 100).toFixed(2)}% | ${(record.evaluation.generalizationGap * 100).toFixed(2)} pp |
| ECE (Calibration) | ${record.evaluation.idMetrics.ece.toFixed(4)} | ${record.evaluation.oodMetrics.ece.toFixed(4)} | \u2014 |
| Brier Score | ${record.evaluation.idMetrics.brierScore.toFixed(4)} | ${record.evaluation.oodMetrics.brierScore.toFixed(4)} | \u2014 |
| Worst-Group Acc | \u2014 | ${(record.evaluation.worstGroupAccuracy * 100).toFixed(2)}% | AURC = ${record.evaluation.aurc.toFixed(4)} |
| Shortcut Vulnerability | \u2014 | \u2014 | ${record.shortcut.overallVulnerabilityScore.toFixed(3)} |
| Rep. MMD\xB2 / CKA | \u2014 | \u2014 | MMD\xB2=${record.representation.mmdSquaredIdVsOod.toFixed(4)}, CKA=${record.representation.ckaInputVsHidden.toFixed(4)} |

## 6. ${isFa ? "\u062A\u062D\u0644\u06CC\u0644 \u0622\u0645\u0627\u0631\u06CC" : "Statistical Analysis"}
- **Bootstrap 95% CI (Gap)**: [${(record.statistics.gapCi95[0] * 100).toFixed(2)}%, ${(record.statistics.gapCi95[1] * 100).toFixed(2)}%]
- **Permutation p-value**: ${record.statistics.permutationTest.pValue.toExponential(3)}
- **McNemar's chi\xB2**: ${record.statistics.mcnemarTest.chiSquare.toFixed(3)} (p = ${record.statistics.mcnemarTest.pValue.toExponential(3)})
- **Effect Size**: Cohen's d = ${record.statistics.effectSize.cohensD.toFixed(3)} (${record.statistics.effectSize.practicalMagnitude}), Cliff's delta = ${record.statistics.effectSize.cliffsDelta.toFixed(3)}
- ${isFa ? record.statistics.interpretationWarningFa : record.statistics.interpretationWarning}

## 7. ${isFa ? "\u0645\u062D\u062F\u0648\u062F\u06CC\u062A\u200C\u0647\u0627 \u0648 \u062A\u06A9\u0631\u0627\u0631\u067E\u0630\u06CC\u0631\u06CC" : "Limitations & Reproducibility"}
${record.limitations.map((l) => `- ${l}`).join("\n")}
- Reproduce via \`seed=${record.seed}\` and \`configHash=${record.configHash}\`.

## 8. ${isFa ? "\u0645\u0646\u0627\u0628\u0639 \u0639\u0644\u0645\u06CC \u0645\u0631\u062C\u0639" : "References"}
- Kornblith et al. (2019), *Similarity of Neural Network Representations Revisited* (CKA).
- Gretton et al. (2012), *A Kernel Two-Sample Test* (MMD).
- Guo et al. (2017), *On Calibration of Modern Neural Networks* (ECE).
- Sagawa et al. (2020), *Distributionally Robust Neural Networks* (Worst-Group Accuracy).
`;
}
function triggerFileDownload(filename, content, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1e3);
}
export {
  clearExperimentRecords,
  exportRecordAsCsv,
  exportRecordAsJson,
  exportRecordAsMarkdown,
  listExperimentRecords,
  saveExperimentRecord,
  triggerFileDownload
};

// ---- Web-only (GitHub Pages) storage helpers: everything lives in the browser's IndexedDB ----
export async function requestPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch {
  }
  return false;
}
export async function exportAllRecordsAsJson() {
  const rows = await listExperimentRecords();
  return JSON.stringify({ app: "OOD-Lab", db: DB_NAME, exportedAt: new Date().toISOString(), records: rows }, null, 2);
}
export async function importRecordsFromJson(text) {
  const parsed = JSON.parse(text);
  const rows = Array.isArray(parsed) ? parsed : parsed.records;
  if (!Array.isArray(rows)) throw new Error("Invalid backup file");
  let n = 0;
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const st = tx.objectStore(STORE_NAME);
    for (const r of rows) {
      if (r && r.experimentId) {
        st.put(r);
        n++;
      }
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return n;
}
