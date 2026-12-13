import { i18n } from "./translations.js";
import { BENCHMARK_SPECS, MODULE_STATUS_MATRIX } from "./benchmarkSuite.js";
import {
  getBuiltinSyntheticDatasets,
  parseCsvDataset,
  parseJsonOrJsonlDataset,
  parseNpyDataset
} from "./datasetManager.js";
import { EXTERNAL_ADAPTER_CONTRACTS } from "./modelAdapter.js";
import { executeDiagnosticPipeline } from "./experimentRunner.js";
import {
  clearExperimentRecords,
  exportRecordAsCsv,
  exportRecordAsJson,
  exportRecordAsMarkdown,
  listExperimentRecords,
  triggerFileDownload
} from "./experimentRegistry.js";
import { runVerificationSuite } from "./verificationSuite.js";
import {
  SCHEMA_VERSION
} from "./schema.js";
import {
  drawCalibrationCurveChart,
  drawCounterfactualSweepChart,
  drawDistributionComparisonChart,
  drawRepresentationProjectionChart,
  drawRobustnessCurveChart,
  drawStatisticalUncertaintyChart,
  exportCanvasPng
} from "./scientificCharts.js";
function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
class LabWorkbench {
  constructor(root, onRecordUpdated) {
    this.activeSection = "overview";
    this.observatoryMode = false;
    this.isRunning = false;
    this.missingStrategy = "impute_mean";
    this.transformConfig = {
      normalization: "zscore",
      trainFraction: 0.7,
      seed: 42
    };
    this.shiftConfig = {
      schemaVersion: SCHEMA_VERSION,
      shiftType: "environment",
      severity: 0.65,
      seed: 42,
      targetFeatureIndices: [0, 1, 2],
      noiseStd: 0.85,
      corruptionRate: 0.4,
      rotationAngleDeg: 55,
      imbalanceRatio: 0.2,
      multiSeverityLevels: [0, 0.2, 0.4, 0.6, 0.8, 1]
    };
    this.modelConfig = {
      schemaVersion: SCHEMA_VERSION,
      kind: "mlp_neural",
      learningRate: 0.14,
      epochs: 75,
      l2Penalty: 5e-3,
      hiddenDim: 10,
      seed: 42
    };
    this.projectionMethod = "pca";
    this.counterfactualFeatureIndex = 2;
    this.hypothesis = i18n.t.workspace.defaultHypothesis;
    this.ingestError = "";
    this.currentRecord = null;
    this.currentShifted = null;
    this.baselineRecord = null;
    this.historyRecords = [];
    this.verificationResults = [];
    this.root = root;
    this.onRecordUpdated = onRecordUpdated;
    this.datasets = getBuiltinSyntheticDatasets(42);
    this.selectedDatasetId = this.datasets[0].id;
    this.counterfactualFeatureIndex = this.datasets[0].spuriousFeatureIndex ?? 0;
    i18n.subscribe(() => {
      if (!this.hypothesis || this.hypothesis === i18n.t.workspace.defaultHypothesis) {
        this.hypothesis = i18n.t.workspace.defaultHypothesis;
      }
      this.render();
    });
    void this.bootstrap();
  }
  async bootstrap() {
    this.historyRecords = await listExperimentRecords();
    this.verificationResults = runVerificationSuite();
    await this.runPipeline(false);
  }
  get activeDataset() {
    return this.datasets.find((d) => d.id === this.selectedDatasetId) ?? this.datasets[0];
  }
  setSeverityFromXR(sev) {
    this.shiftConfig.severity = Math.max(0, Math.min(1, sev));
    void this.runPipeline(false);
  }
  async runPipeline(persist = true) {
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      const result = await executeDiagnosticPipeline({
        dataset: this.activeDataset,
        transformConfig: { ...this.transformConfig, seed: this.shiftConfig.seed },
        shiftConfig: this.shiftConfig,
        modelConfig: { ...this.modelConfig, seed: this.shiftConfig.seed },
        projectionMethod: this.projectionMethod,
        counterfactualFeatureIndex: this.counterfactualFeatureIndex,
        hypothesis: this.hypothesis,
        persist
      });
      this.currentRecord = result.record;
      this.currentShifted = result.shifted;
      if (!this.baselineRecord) {
        this.baselineRecord = result.record;
      }
      if (persist) {
        this.historyRecords = await listExperimentRecords();
      }
      this.onRecordUpdated(result.record);
    } finally {
      this.isRunning = false;
      this.render();
    }
  }
  async handleFileUpload(file) {
    this.ingestError = "";
    try {
      const lower = file.name.toLowerCase();
      let parsed;
      if (lower.endsWith(".npy")) {
        const buf = await file.arrayBuffer();
        parsed = parseNpyDataset(buf, file.name, this.missingStrategy);
      } else if (lower.endsWith(".json") || lower.endsWith(".jsonl")) {
        const text = await file.text();
        parsed = parseJsonOrJsonlDataset(text, file.name, this.missingStrategy);
      } else {
        const text = await file.text();
        parsed = parseCsvDataset(text, file.name, this.missingStrategy);
      }
      this.datasets = [parsed, ...this.datasets.filter((d) => d.id !== parsed.id)];
      this.selectedDatasetId = parsed.id;
      this.counterfactualFeatureIndex = parsed.spuriousFeatureIndex ?? 0;
      await this.runPipeline(true);
    } catch (err) {
      this.ingestError = err instanceof Error ? err.message : String(err);
      this.render();
    }
  }
  render() {
    const t = i18n.t;
    const isFa = i18n.language === "fa";
    const rec = this.currentRecord;
    const navHtml = `
      <aside class="lab-nav" aria-label="Laboratory Navigation">
        <div class="lab-nav-group-label">${escapeHtml(t.navGroups.observatory)}</div>
        ${this.navBtn("overview", "00", t.navItems.overview)}
        ${this.navBtn("workspace", "WS", t.navItems.workspace)}
        <div class="lab-nav-group-label">${escapeHtml(t.navGroups.modules)}</div>
        ${this.navBtn("shift", "M01", t.navItems.shift)}
        ${this.navBtn("shortcut", "M02", t.navItems.shortcut)}
        ${this.navBtn("counterfactual", "M03", t.navItems.counterfactual)}
        ${this.navBtn("representation", "M04", t.navItems.representation)}
        ${this.navBtn("generalization", "M05", t.navItems.generalization)}
        ${this.navBtn("statistics", "M06", t.navItems.statistics)}
        <div class="lab-nav-group-label">${escapeHtml(t.navGroups.validation)}</div>
        ${this.navBtn("benchmarks", "QA", t.navItems.benchmarks)}
        ${this.navBtn("history", "LOG", t.navItems.history)}
        ${this.navBtn("docs", "DOC", t.navItems.docs)}
      </aside>
    `;
    const telemetryHtml = rec ? `
      <div class="lab-telemetry-strip">
        <div class="lab-telemetry-item"><span>${escapeHtml(t.telemetry.idAcc)}</span><span class="lab-telemetry-val">${(rec.evaluation.idMetrics.accuracy * 100).toFixed(1)}%</span></div>
        <div class="lab-telemetry-item"><span>${escapeHtml(t.telemetry.oodAcc)}</span><span class="lab-telemetry-val">${(rec.evaluation.oodMetrics.accuracy * 100).toFixed(1)}%</span></div>
        <div class="lab-telemetry-item"><span>${escapeHtml(t.telemetry.genGap)}</span><span class="lab-telemetry-val">${(rec.evaluation.generalizationGap * 100).toFixed(1)}pp</span></div>
        <div class="lab-telemetry-item"><span>${escapeHtml(t.telemetry.ece)}</span><span class="lab-telemetry-val">${rec.evaluation.oodMetrics.ece.toFixed(3)}</span></div>
        <div class="lab-telemetry-item"><span>${escapeHtml(t.telemetry.shortcutVuln)}</span><span class="lab-telemetry-val">${rec.shortcut.overallVulnerabilityScore.toFixed(2)}</span></div>
        <div class="lab-telemetry-item"><span>${escapeHtml(t.telemetry.pValue)}</span><span class="lab-telemetry-val">${rec.statistics.permutationTest.pValue.toExponential(1)}</span></div>
        <div class="lab-telemetry-item"><span>${escapeHtml(t.telemetry.seed)}</span><span class="lab-telemetry-val">${rec.seed}</span></div>
      </div>` : "";
    this.root.innerHTML = `
      <header class="lab-topbar">
        <div class="lab-brand">
          <span class="lab-brand-title">${escapeHtml(t.appName)}</span>
          <span class="lab-brand-sub">${escapeHtml(t.appSubtitle)}</span>
        </div>
        <div class="lab-actions">
          <button class="btn-hair primary" id="btn-run-global">${escapeHtml(t.runExperiment)}</button>
          <button class="btn-hair" id="btn-toggle-observatory">${escapeHtml(
      this.observatoryMode ? t.spatialModeOff : t.spatialModeOn
    )}</button>
          <button class="btn-hair" id="btn-toggle-lang">${escapeHtml(t.langSwitchLabel)}</button>
        </div>
      </header>
      <div class="lab-shell">
        ${this.observatoryMode ? "" : navHtml}
        <main class="lab-stage">
          <section class="lab-panel ${this.observatoryMode ? "collapsed" : ""}" aria-live="polite">
            <div class="lab-panel-header">
              <h2 class="lab-panel-title">${escapeHtml(this.getSectionTitle(isFa))}</h2>
              <span class="lab-panel-meta">${rec ? `${escapeHtml(rec.experimentId)} \xB7 ${escapeHtml(rec.configHash)}` : "INITIALIZING"}</span>
            </div>
            <div class="lab-panel-body">
              ${this.renderActiveSection(isFa)}
            </div>
          </section>
        </main>
      </div>
      ${telemetryHtml}
    `;
    this.bindEvents();
    this.drawVisibleCharts(isFa);
  }
  navBtn(id, code, label) {
    return `<button class="lab-nav-item ${this.activeSection === id ? "active" : ""}" data-nav="${id}">
      <span>${escapeHtml(label)}</span>
      <span class="lab-nav-code">${code}</span>
    </button>`;
  }
  getSectionTitle(isFa) {
    const t = i18n.t;
    switch (this.activeSection) {
      case "overview":
        return t.overview.heading;
      case "workspace":
        return t.workspace.heading;
      case "shift":
        return t.modules.m01Title;
      case "shortcut":
        return t.modules.m02Title;
      case "counterfactual":
        return t.modules.m03Title;
      case "representation":
        return t.modules.m04Title;
      case "generalization":
        return t.modules.m05Title;
      case "statistics":
        return t.modules.m06Title;
      case "benchmarks":
        return t.benchmarks.heading;
      case "history":
        return t.history.heading;
      case "docs":
        return t.docs.heading;
    }
    return isFa ? "OOD-Lab" : "OOD-Lab";
  }
  renderActiveSection(isFa) {
    const t = i18n.t;
    const ds = this.activeDataset;
    const rec = this.currentRecord;
    const provenanceBanner = ds.isSynthetic ? `<div class="note-line">${escapeHtml(t.labels.syntheticNotice)} (${escapeHtml(ds.license)})</div>` : `<div class="note-line info">${escapeHtml(t.labels.empiricalNotice)}</div>`;
    if (this.activeSection === "overview") {
      return `
        <p>${escapeHtml(t.overview.mission)}</p>
        <div class="note-line info"><strong>${escapeHtml(t.overview.philosophy)}</strong></div>
        <div class="hair-divider"></div>
        <div class="hair-label">${escapeHtml(t.overview.workflowTitle)}</div>
        <div class="hair-grid">
          ${t.overview.workflowSteps.map(
        (step, idx) => `
            <div class="hair-cell">
              <div class="hair-label">STEP 0${idx + 1}</div>
              <div class="hair-value" style="font-size:13px">${escapeHtml(step)}</div>
            </div>`
      ).join("")}
        </div>
        <div class="hair-divider"></div>
        <div class="hair-label">${escapeHtml(t.overview.epistemicTitle)}</div>
        <ul>
          ${t.overview.epistemicPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
        </ul>
        <div class="hair-divider"></div>
        <p class="hair-sub">${escapeHtml(t.institutionNote)}</p>
        <div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap;">
          <button class="btn-hair primary" data-nav-jump="workspace">${escapeHtml(t.overview.quickLaunch)}</button>
          <button class="btn-hair" data-nav-jump="benchmarks">${escapeHtml(t.navItems.benchmarks)}</button>
        </div>
      `;
    }
    if (this.activeSection === "workspace") {
      return `
        ${provenanceBanner}
        ${this.ingestError ? `<div class="note-line" style="border-color:var(--accent-rose);color:var(--accent-rose)">${escapeHtml(this.ingestError)}</div>` : ""}
        <div class="form-grid">
          <div class="field">
            <label>${escapeHtml(t.workspace.datasetSource)}</label>
            <select id="ws-dataset">
              ${this.datasets.map(
        (d) => `<option value="${escapeHtml(d.id)}" ${d.id === ds.id ? "selected" : ""}>${escapeHtml(
          isFa ? d.nameFa : d.name
        )}</option>`
      ).join("")}
            </select>
          </div>
          <div class="field">
            <label>${escapeHtml(t.workspace.missingStrategy)}</label>
            <select id="ws-missing">
              <option value="impute_mean" ${this.missingStrategy === "impute_mean" ? "selected" : ""}>Impute Column Mean</option>
              <option value="drop_rows" ${this.missingStrategy === "drop_rows" ? "selected" : ""}>Drop Incomplete Rows</option>
            </select>
          </div>
          <div class="field">
            <label>${escapeHtml(t.workspace.normalization)}</label>
            <select id="ws-norm">
              <option value="zscore" ${this.transformConfig.normalization === "zscore" ? "selected" : ""}>Z-Score Standardization</option>
              <option value="minmax" ${this.transformConfig.normalization === "minmax" ? "selected" : ""}>Min-Max [0, 1]</option>
              <option value="none" ${this.transformConfig.normalization === "none" ? "selected" : ""}>None (Raw)</option>
            </select>
          </div>
          <div class="field">
            <label>${escapeHtml(t.workspace.modelKind)}</label>
            <select id="ws-model">
              <option value="mlp_neural" ${this.modelConfig.kind === "mlp_neural" ? "selected" : ""}>2-Layer MLP Neural Net</option>
              <option value="logistic_regression" ${this.modelConfig.kind === "logistic_regression" ? "selected" : ""}>L2 Logistic Regression</option>
              <option value="nearest_centroid" ${this.modelConfig.kind === "nearest_centroid" ? "selected" : ""}>Nearest-Centroid Prototype</option>
              <option value="ridge_regression" ${this.modelConfig.kind === "ridge_regression" ? "selected" : ""}>Ridge Linear Regressor</option>
            </select>
          </div>
          <div class="field">
            <label>${escapeHtml(t.workspace.seed)}</label>
            <input id="ws-seed" type="number" value="${this.shiftConfig.seed}" min="1" max="999999" />
          </div>
          <div class="field">
            <label>${escapeHtml(t.workspace.epochs)} <span>${this.modelConfig.epochs}</span></label>
            <input id="ws-epochs" type="range" min="20" max="200" step="5" value="${this.modelConfig.epochs}" />
          </div>
        </div>
        <div class="field" style="margin-bottom:14px;">
          <label>${escapeHtml(t.workspace.uploadLabel)}</label>
          <input id="ws-file" type="file" accept=".csv,.json,.jsonl,.npy" />
          <span class="hair-sub">${escapeHtml(t.workspace.uploadHint)}</span>
        </div>
        <div class="field" style="margin-bottom:14px;">
          <label>${escapeHtml(t.workspace.hypothesisLabel)}</label>
          <textarea id="ws-hypothesis" rows="2">${escapeHtml(this.hypothesis)}</textarea>
        </div>
        <button class="btn-hair primary" id="ws-execute">${escapeHtml(t.workspace.executeBtn)}</button>
        <div class="hair-divider"></div>
        <div class="hair-label">${escapeHtml(t.workspace.missingAuditTitle)}</div>
        <div class="hair-grid">
          <div class="hair-cell"><div class="hair-label">Samples \xD7 Features</div><div class="hair-value">${ds.samples.length} \xD7 ${ds.featureNames.length}</div></div>
          <div class="hair-cell"><div class="hair-label">Missing Cells</div><div class="hair-value">${ds.missingAudit.missingCells} / ${ds.missingAudit.totalCells}</div></div>
          <div class="hair-cell"><div class="hair-label">Imputed / Dropped</div><div class="hair-value">${ds.missingAudit.imputedCells} / ${ds.missingAudit.droppedRows}</div></div>
          <div class="hair-cell"><div class="hair-label">Task Type</div><div class="hair-value">${ds.taskType}</div></div>
        </div>
        <div class="note-line">${escapeHtml(t.workspace.adapterNote)}</div>
      `;
    }
    if (!rec || !this.currentShifted) {
      return `<p>Running initial diagnostic pipeline...</p>`;
    }
    if (this.activeSection === "shift") {
      const sh = this.currentShifted;
      return `
        <p>${escapeHtml(t.modules.m01Desc)}</p>
        ${provenanceBanner}
        <div class="form-grid">
          <div class="field">
            <label>${escapeHtml(t.labels.shiftType)}</label>
            <select id="m01-type">
              ${[
        "covariate",
        "label",
        "concept",
        "corruption",
        "noise",
        "imbalance",
        "domain",
        "environment",
        "perturbation",
        "multi_severity"
      ].map(
        (st) => `<option value="${st}" ${this.shiftConfig.shiftType === st ? "selected" : ""}>${st.toUpperCase()}</option>`
      ).join("")}
            </select>
          </div>
          <div class="field">
            <label>${escapeHtml(t.labels.severity)} <span>${this.shiftConfig.severity.toFixed(2)}</span></label>
            <input id="m01-sev" type="range" min="0" max="1" step="0.05" value="${this.shiftConfig.severity}" />
          </div>
          <div class="field">
            <label>${escapeHtml(t.labels.noiseStd)} <span>${this.shiftConfig.noiseStd.toFixed(2)}</span></label>
            <input id="m01-noise" type="range" min="0.1" max="2.5" step="0.05" value="${this.shiftConfig.noiseStd}" />
          </div>
          <div class="field">
            <label>${escapeHtml(t.labels.rotationDeg)} <span>${this.shiftConfig.rotationAngleDeg}\xB0</span></label>
            <input id="m01-rot" type="range" min="0" max="180" step="5" value="${this.shiftConfig.rotationAngleDeg}" />
          </div>
        </div>
        <div class="hair-grid">
          <div class="hair-cell"><div class="hair-label">Mean Drift (L2)</div><div class="hair-value">${sh.summary.featureMeanDriftL2.toFixed(3)}</div></div>
          <div class="hair-cell"><div class="hair-label">Variance Ratio</div><div class="hair-value">${sh.summary.featureVarianceRatio.toFixed(3)}\xD7</div></div>
          <div class="hair-cell"><div class="hair-label">Target Drift</div><div class="hair-value">${sh.summary.targetDistributionDrift.toFixed(3)}</div></div>
          <div class="hair-cell"><div class="hair-label">Seed / Hash</div><div class="hair-value" style="font-size:12px">${rec.seed} \xB7 ${rec.configHash}</div></div>
        </div>
        <div class="chart-frame">
          <div class="chart-toolbar">
            <span class="hair-label">Feature Distribution Comparison (ID vs. Shifted OOD)</span>
            <button class="btn-hair" data-export-png="chart-shift">${escapeHtml(t.labels.exportPng)}</button>
          </div>
          <canvas id="chart-shift" class="chart-canvas"></canvas>
        </div>
      `;
    }
    if (this.activeSection === "shortcut") {
      const sc = rec.shortcut;
      return `
        <p>${escapeHtml(t.modules.m02Desc)}</p>
        <div class="hair-grid">
          <div class="hair-cell"><div class="hair-label">Overall Vulnerability</div><div class="hair-value">${sc.overallVulnerabilityScore.toFixed(3)}</div></div>
          <div class="hair-cell"><div class="hair-label">BG Sensitivity Drop</div><div class="hair-value">${(sc.backgroundSensitivityDrop * 100).toFixed(1)}pp</div></div>
          <div class="hair-cell"><div class="hair-label">Aligned Group (G0)</div><div class="hair-value">${(sc.alignedGroupAccuracy * 100).toFixed(1)}%</div></div>
          <div class="hair-cell"><div class="hair-label">Conflicting Group (G1)</div><div class="hair-value">${(sc.conflictingGroupAccuracy * 100).toFixed(1)}%</div></div>
        </div>
        <div class="note-line">${escapeHtml(isFa ? sc.statisticalNoteFa : sc.statisticalNote)}</div>
        <table class="sci-table">
          <thead>
            <tr>
              <th>Feature</th>
              <th>Corr (r)</th>
              <th>MI (nats)</th>
              <th>Ablation Drop</th>
              <th>CF Flip</th>
              <th>p (Holm)</th>
              <th>Diagnosis</th>
            </tr>
          </thead>
          <tbody>
            ${sc.features.map((f) => {
        const badgeCls = f.classification === "statistically_supported_shortcut" ? "status-fail" : f.classification === "suspected_shortcut" ? "status-warn" : "status-pass";
        return `
                <tr>
                  <td>${escapeHtml(f.featureName)}</td>
                  <td class="mono">${f.spuriousCorrelation.toFixed(3)}</td>
                  <td class="mono">${f.mutualInfoEstimate.toFixed(3)}</td>
                  <td class="mono">${(f.ablationAccuracyDrop * 100).toFixed(1)}%</td>
                  <td class="mono">${(f.counterfactualFlipRate * 100).toFixed(1)}%</td>
                  <td class="mono">${f.pValueHolm.toExponential(2)}</td>
                  <td><span class="status-tag ${badgeCls}">${f.classification.replace(/_/g, " ")}</span></td>
                </tr>`;
      }).join("")}
          </tbody>
        </table>
      `;
    }
    if (this.activeSection === "counterfactual") {
      const cf = rec.counterfactual;
      return `
        <p>${escapeHtml(t.modules.m03Desc)}</p>
        <div class="form-grid">
          <div class="field">
            <label>${escapeHtml(t.labels.targetFeature)}</label>
            <select id="m03-feat">
              ${ds.featureNames.map(
        (fn, idx) => `<option value="${idx}" ${idx === this.counterfactualFeatureIndex ? "selected" : ""}>${escapeHtml(
          fn
        )}</option>`
      ).join("")}
            </select>
          </div>
        </div>
        <div class="hair-grid">
          <div class="hair-cell"><div class="hair-label">Mean CF Norm (L2)</div><div class="hair-value">${cf.meanCounterfactualL2.toFixed(3)}</div></div>
          <div class="hair-cell"><div class="hair-label">Overall Flip Rate</div><div class="hair-value">${(cf.overallFlipRate * 100).toFixed(1)}%</div></div>
          <div class="hair-cell"><div class="hair-label">Transition 0\u21921 / 1\u21920</div><div class="hair-value">${cf.transitionMatrix[0][1]} / ${cf.transitionMatrix[1][0]}</div></div>
        </div>
        <div class="note-line">${escapeHtml(isFa ? cf.causalDisclaimerFa : cf.causalDisclaimer)}</div>
        <div class="chart-frame">
          <div class="chart-toolbar">
            <span class="hair-label">Intervention Sensitivity Sweep (\u0394x_j)</span>
            <button class="btn-hair" data-export-png="chart-cf">${escapeHtml(t.labels.exportPng)}</button>
          </div>
          <canvas id="chart-cf" class="chart-canvas"></canvas>
        </div>
      `;
    }
    if (this.activeSection === "representation") {
      const rep = rec.representation;
      return `
        <p>${escapeHtml(t.modules.m04Desc)}</p>
        <div class="form-grid">
          <div class="field">
            <label>${escapeHtml(t.labels.projectionMethod)}</label>
            <select id="m04-method">
              <option value="pca" ${this.projectionMethod === "pca" ? "selected" : ""}>Exact Jacobi PCA</option>
              <option value="tsne" ${this.projectionMethod === "tsne" ? "selected" : ""}>t-SNE (Pairwise Affinity)</option>
              <option value="umap_knn" ${this.projectionMethod === "umap_knn" ? "selected" : ""}>UMAP-Style k-NN Graph</option>
            </select>
          </div>
        </div>
        <div class="hair-grid">
          <div class="hair-cell"><div class="hair-label">Linear CKA (X vs H1)</div><div class="hair-value">${rep.ckaInputVsHidden.toFixed(4)}</div></div>
          <div class="hair-cell"><div class="hair-label">RBF MMD\xB2 (ID vs OOD)</div><div class="hair-value">${rep.mmdSquaredIdVsOod.toFixed(4)}</div></div>
          <div class="hair-cell"><div class="hair-label">Domain Separability AUC</div><div class="hair-value">${rep.domainSeparabilityAuc.toFixed(3)}</div></div>
          <div class="hair-cell"><div class="hair-label">Silhouette (ID / OOD)</div><div class="hair-value">${rep.silhouetteId.toFixed(2)} / ${rep.silhouetteOod.toFixed(2)}</div></div>
        </div>
        <div class="chart-frame">
          <div class="chart-toolbar">
            <span class="hair-label">Embedding Space &amp; Shift Trajectories (${rep.method.toUpperCase()})</span>
            <button class="btn-hair" data-export-png="chart-rep">${escapeHtml(t.labels.exportPng)}</button>
          </div>
          <canvas id="chart-rep" class="chart-canvas"></canvas>
        </div>
        <table class="sci-table">
          <thead>
            <tr><th>Layer</th><th>CKA (ID vs OOD)</th><th>RBF MMD\xB2</th><th>Centroid Drift L2</th><th>Domain AUC</th></tr>
          </thead>
          <tbody>
            ${rep.layerComparisons.map(
        (lc) => `
              <tr>
                <td>${escapeHtml(lc.layerName)}</td>
                <td class="mono">${lc.ckaSimilarity.toFixed(4)}</td>
                <td class="mono">${lc.mmdSquared.toFixed(4)}</td>
                <td class="mono">${lc.centroidDriftL2.toFixed(4)}</td>
                <td class="mono">${lc.domainSeparabilityAuc.toFixed(3)}</td>
              </tr>`
      ).join("")}
          </tbody>
        </table>
      `;
    }
    if (this.activeSection === "generalization") {
      const ev = rec.evaluation;
      const base = this.baselineRecord;
      return `
        <p>${escapeHtml(t.modules.m05Desc)}</p>
        <div class="hair-grid">
          <div class="hair-cell"><div class="hair-label">ID Acc / R\xB2</div><div class="hair-value">${(ev.idMetrics.accuracy * 100).toFixed(1)}%</div></div>
          <div class="hair-cell"><div class="hair-label">OOD Acc / R\xB2</div><div class="hair-value">${(ev.oodMetrics.accuracy * 100).toFixed(1)}%</div></div>
          <div class="hair-cell"><div class="hair-label">Worst-Group Acc</div><div class="hair-value">${(ev.worstGroupAccuracy * 100).toFixed(1)}%</div></div>
          <div class="hair-cell"><div class="hair-label">OOD ECE / Brier / NLL</div><div class="hair-value" style="font-size:13px">${ev.oodMetrics.ece.toFixed(3)} / ${ev.oodMetrics.brierScore.toFixed(3)} / ${ev.oodMetrics.nll.toFixed(2)}</div></div>
        </div>
        <div class="hair-grid">
          <div class="hair-cell"><div class="hair-label">Correct Conf Mean</div><div class="hair-value">${ev.oodMetrics.correctConfidenceMean.toFixed(3)}</div></div>
          <div class="hair-cell"><div class="hair-label">Error Conf Mean</div><div class="hair-value">${ev.oodMetrics.errorConfidenceMean.toFixed(3)}</div></div>
          <div class="hair-cell"><div class="hair-label">AURC</div><div class="hair-value">${ev.aurc.toFixed(4)}</div></div>
          <div class="hair-cell"><div class="hair-label">Baseline vs Current Gap</div><div class="hair-value">${base ? ((ev.oodMetrics.accuracy - base.evaluation.oodMetrics.accuracy) * 100).toFixed(1) + "pp" : "\u2014"}</div></div>
        </div>
        <div class="chart-frame">
          <div class="chart-toolbar">
            <span class="hair-label">Multi-Severity Robustness Curve (with 95% Bootstrap CI)</span>
            <button class="btn-hair" data-export-png="chart-robust">${escapeHtml(t.labels.exportPng)}</button>
          </div>
          <canvas id="chart-robust" class="chart-canvas"></canvas>
        </div>
        <div class="chart-frame">
          <div class="chart-toolbar">
            <span class="hair-label">Reliability Calibration Curve (ID vs. OOD)</span>
            <button class="btn-hair" data-export-png="chart-cal">${escapeHtml(t.labels.exportPng)}</button>
          </div>
          <canvas id="chart-cal" class="chart-canvas"></canvas>
        </div>
      `;
    }
    if (this.activeSection === "statistics") {
      const st = rec.statistics;
      return `
        <p>${escapeHtml(t.modules.m06Desc)}</p>
        <div class="note-line">${escapeHtml(isFa ? st.interpretationWarningFa : st.interpretationWarning)}</div>
        <div class="hair-grid">
          <div class="hair-cell"><div class="hair-label">Sample Sizes (ID / OOD)</div><div class="hair-value">${st.nId} / ${st.nOod}</div></div>
          <div class="hair-cell"><div class="hair-label">Gap 95% Bootstrap CI</div><div class="hair-value" style="font-size:13px">[${(st.gapCi95[0] * 100).toFixed(1)}%, ${(st.gapCi95[1] * 100).toFixed(1)}%]</div></div>
          <div class="hair-cell"><div class="hair-label">Cohen's d (${st.effectSize.practicalMagnitude})</div><div class="hair-value">${st.effectSize.cohensD.toFixed(3)}</div></div>
          <div class="hair-cell"><div class="hair-label">Cliff's \u03B4 / Odds Ratio</div><div class="hair-value" style="font-size:13px">${st.effectSize.cliffsDelta.toFixed(3)} / ${st.effectSize.oddsRatio.toFixed(2)}</div></div>
        </div>
        <div class="chart-frame">
          <div class="chart-toolbar">
            <span class="hair-label">Bootstrap 95% Confidence Intervals</span>
            <button class="btn-hair" data-export-png="chart-stats">${escapeHtml(t.labels.exportPng)}</button>
          </div>
          <canvas id="chart-stats" class="chart-canvas"></canvas>
        </div>
        <table class="sci-table">
          <thead><tr><th>Hypothesis Test (${st.multipleComparisonCorrection.method})</th><th>Raw p</th><th>Adjusted p</th><th>\u03B1 = 0.05</th></tr></thead>
          <tbody>
            ${st.multipleComparisonCorrection.adjustedPValues.map(
        (h) => `
              <tr>
                <td>${escapeHtml(h.hypothesis)}</td>
                <td class="mono">${h.rawP.toExponential(3)}</td>
                <td class="mono">${h.adjustedP.toExponential(3)}</td>
                <td><span class="status-tag ${h.significantAlpha05 ? "status-warn" : "status-info"}">${h.significantAlpha05 ? "SIGNIFICANT" : "NS"}</span></td>
              </tr>`
      ).join("")}
          </tbody>
        </table>
        <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn-hair" id="exp-json">${escapeHtml(t.labels.exportJson)}</button>
          <button class="btn-hair" id="exp-csv">${escapeHtml(t.labels.exportCsv)}</button>
          <button class="btn-hair" id="exp-md">${escapeHtml(t.labels.exportMarkdown)}</button>
          <button class="btn-hair" id="exp-print">${escapeHtml(t.labels.printPdf)}</button>
        </div>
      `;
    }
    if (this.activeSection === "benchmarks") {
      const allPass = this.verificationResults.every((r) => r.passed);
      return `
        <table class="sci-table">
          <thead><tr><th>Benchmark</th><th>Shift</th><th>Objective</th><th>Baseline &amp; Limitations</th><th>Action</th></tr></thead>
          <tbody>
            ${BENCHMARK_SPECS.map(
        (bm) => `
              <tr>
                <td><strong>${escapeHtml(isFa ? bm.nameFa : bm.name)}</strong><br/><span class="hair-sub">${escapeHtml(bm.reproducibilityNotes)}</span></td>
                <td class="mono">${bm.shiftType} (${bm.severity})</td>
                <td>${escapeHtml(isFa ? bm.objectiveFa : bm.objective)}</td>
                <td><span class="hair-sub">${escapeHtml(isFa ? bm.baselineDefinitionFa : bm.baselineDefinition)}<br/>Limit: ${escapeHtml(isFa ? bm.limitationsFa : bm.limitations)}</span></td>
                <td><button class="btn-hair" data-run-bench="${bm.id}">${escapeHtml(t.benchmarks.runBenchmark)}</button></td>
              </tr>`
      ).join("")}
          </tbody>
        </table>
        <div class="hair-divider"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span class="hair-label">${escapeHtml(t.benchmarks.verificationTitle)}</span>
          <div style="display:flex;gap:10px;align-items:center;">
            <span class="status-tag ${allPass ? "status-pass" : "status-fail"}">${escapeHtml(
        allPass ? t.benchmarks.allPassed : t.benchmarks.someFailed
      )}</span>
            <button class="btn-hair primary" id="btn-run-qa">${escapeHtml(t.benchmarks.runVerification)}</button>
          </div>
        </div>
        <table class="sci-table">
          <thead><tr><th>ID</th><th>Suite</th><th>Assertion</th><th>Expected</th><th>Actual</th><th>Status</th></tr></thead>
          <tbody>
            ${this.verificationResults.map(
        (v) => `
              <tr>
                <td class="mono">${v.id}</td>
                <td>${escapeHtml(v.suite)}</td>
                <td>${escapeHtml(v.name)}</td>
                <td class="mono">${escapeHtml(v.expected)}</td>
                <td class="mono">${escapeHtml(v.actual)}</td>
                <td><span class="status-tag ${v.passed ? "status-pass" : "status-fail"}">${v.passed ? "PASS" : "FAIL"}</span></td>
              </tr>`
      ).join("")}
          </tbody>
        </table>
      `;
    }
    if (this.activeSection === "history") {
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span class="hair-sub">${this.historyRecords.length} archived experiment(s)</span>
          <button class="btn-hair" id="btn-clear-history">${escapeHtml(t.history.clearHistory)}</button>
        </div>
        ${this.historyRecords.length === 0 ? `<p>${escapeHtml(t.history.empty)}</p>` : `<table class="sci-table">
                <thead><tr><th>Experiment</th><th>Dataset / Shift</th><th>ID \u2192 OOD</th><th>ECE</th><th>p-value</th><th>Action</th></tr></thead>
                <tbody>
                  ${this.historyRecords.map(
        (h) => `
                    <tr>
                      <td class="mono">${escapeHtml(h.experimentId)}<br/><span class="hair-sub">${escapeHtml(h.configHash)}</span></td>
                      <td>${escapeHtml(h.datasetId)} \xB7 ${h.shiftConfig.shiftType} (${h.shiftConfig.severity.toFixed(2)})</td>
                      <td class="mono">${(h.evaluation.idMetrics.accuracy * 100).toFixed(1)}% \u2192 ${(h.evaluation.oodMetrics.accuracy * 100).toFixed(1)}%</td>
                      <td class="mono">${h.evaluation.oodMetrics.ece.toFixed(3)}</td>
                      <td class="mono">${h.statistics.permutationTest.pValue.toExponential(1)}</td>
                      <td><button class="btn-hair" data-load-exp="${escapeHtml(h.experimentId)}">${escapeHtml(t.history.loadRecord)}</button></td>
                    </tr>`
      ).join("")}
                </tbody>
              </table>`}
      `;
    }
    return `
      <div class="hair-label">${escapeHtml(t.docs.statusTitle)}</div>
      <table class="sci-table">
        <thead><tr><th>Module</th><th>Status</th><th>Documented Limitations</th></tr></thead>
        <tbody>
          ${MODULE_STATUS_MATRIX.map(
      (m) => `
            <tr>
              <td><strong>${escapeHtml(m.code)}</strong> \u2014 ${escapeHtml(isFa ? m.nameFa : m.nameEn)}</td>
              <td><span class="status-tag ${m.status === "implemented_tested" ? "status-pass" : "status-warn"}">${m.status.replace(/_/g, " ")}</span></td>
              <td>${escapeHtml(isFa ? m.limitationsFa : m.limitationsEn)}</td>
            </tr>`
    ).join("")}
        </tbody>
      </table>
      <div class="hair-divider"></div>
      <div class="hair-label">${escapeHtml(t.docs.adaptersTitle)}</div>
      <table class="sci-table">
        <thead><tr><th>Framework</th><th>Execution Mode</th><th>Limitations &amp; Contract</th></tr></thead>
        <tbody>
          ${EXTERNAL_ADAPTER_CONTRACTS.map(
      (a) => `
            <tr>
              <td class="mono">${a.framework}</td>
              <td><span class="status-tag status-info">${a.executionMode}</span></td>
              <td>${escapeHtml(isFa ? a.limitationsFa : a.limitations)}</td>
            </tr>`
    ).join("")}
        </tbody>
      </table>
      <div class="hair-divider"></div>
      <div class="hair-label">${escapeHtml(t.docs.deployTitle)}</div>
      <p class="hair-sub">Static Vite + ES Module bundle (<code>npm run build</code> \u2192 <code>dist/</code>). Zero mandatory backend or paid APIs; IndexedDB persists local experiment provenance and WebGL renders the 3D manifold via XR Blocks.</p>
    `;
  }
  bindEvents() {
    this.root.querySelector("#btn-toggle-lang")?.addEventListener("click", () => i18n.toggle());
    this.root.querySelector("#btn-toggle-observatory")?.addEventListener("click", () => {
      this.observatoryMode = !this.observatoryMode;
      this.render();
    });
    this.root.querySelector("#btn-run-global")?.addEventListener("click", () => {
      void this.runPipeline(true);
    });
    this.root.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", () => {
        this.activeSection = el.dataset.nav;
        this.render();
      });
    });
    this.root.querySelectorAll("[data-nav-jump]").forEach((el) => {
      el.addEventListener("click", () => {
        this.activeSection = el.dataset.navJump;
        this.render();
      });
    });
    this.root.querySelector("#ws-dataset")?.addEventListener("change", (e) => {
      this.selectedDatasetId = e.target.value;
      this.counterfactualFeatureIndex = this.activeDataset.spuriousFeatureIndex ?? 0;
      void this.runPipeline(false);
    });
    this.root.querySelector("#ws-missing")?.addEventListener("change", (e) => {
      this.missingStrategy = e.target.value;
    });
    this.root.querySelector("#ws-norm")?.addEventListener("change", (e) => {
      this.transformConfig.normalization = e.target.value;
      void this.runPipeline(false);
    });
    this.root.querySelector("#ws-model")?.addEventListener("change", (e) => {
      this.modelConfig.kind = e.target.value;
      void this.runPipeline(false);
    });
    this.root.querySelector("#ws-seed")?.addEventListener("change", (e) => {
      this.shiftConfig.seed = Math.max(1, Number(e.target.value) || 42);
      void this.runPipeline(false);
    });
    this.root.querySelector("#ws-epochs")?.addEventListener("change", (e) => {
      this.modelConfig.epochs = Number(e.target.value) || 75;
      void this.runPipeline(false);
    });
    this.root.querySelector("#ws-hypothesis")?.addEventListener("change", (e) => {
      this.hypothesis = e.target.value;
    });
    this.root.querySelector("#ws-file")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) void this.handleFileUpload(file);
    });
    this.root.querySelector("#ws-execute")?.addEventListener("click", () => {
      void this.runPipeline(true);
    });
    this.root.querySelector("#m01-type")?.addEventListener("change", (e) => {
      this.shiftConfig.shiftType = e.target.value;
      void this.runPipeline(false);
    });
    this.root.querySelector("#m01-sev")?.addEventListener("change", (e) => {
      this.shiftConfig.severity = Number(e.target.value);
      void this.runPipeline(false);
    });
    this.root.querySelector("#m01-noise")?.addEventListener("change", (e) => {
      this.shiftConfig.noiseStd = Number(e.target.value);
      void this.runPipeline(false);
    });
    this.root.querySelector("#m01-rot")?.addEventListener("change", (e) => {
      this.shiftConfig.rotationAngleDeg = Number(e.target.value);
      void this.runPipeline(false);
    });
    this.root.querySelector("#m03-feat")?.addEventListener("change", (e) => {
      this.counterfactualFeatureIndex = Number(e.target.value);
      void this.runPipeline(false);
    });
    this.root.querySelector("#m04-method")?.addEventListener("change", (e) => {
      this.projectionMethod = e.target.value;
      void this.runPipeline(false);
    });
    this.root.querySelector("#exp-json")?.addEventListener("click", () => {
      if (this.currentRecord) {
        triggerFileDownload(
          `${this.currentRecord.experimentId}.json`,
          exportRecordAsJson(this.currentRecord),
          "application/json"
        );
      }
    });
    this.root.querySelector("#exp-csv")?.addEventListener("click", () => {
      if (this.currentRecord) {
        triggerFileDownload(
          `${this.currentRecord.experimentId}.csv`,
          exportRecordAsCsv(this.currentRecord),
          "text/csv"
        );
      }
    });
    this.root.querySelector("#exp-md")?.addEventListener("click", () => {
      if (this.currentRecord) {
        triggerFileDownload(
          `${this.currentRecord.experimentId}.md`,
          exportRecordAsMarkdown(this.currentRecord, i18n.language),
          "text/markdown"
        );
      }
    });
    this.root.querySelector("#exp-print")?.addEventListener("click", () => window.print());
    this.root.querySelectorAll("[data-export-png]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const canvasId = btn.dataset.exportPng;
        const canvas = canvasId ? this.root.querySelector(`#${canvasId}`) : null;
        if (canvas) exportCanvasPng(canvas, `${canvasId}-${this.currentRecord?.experimentId ?? "plot"}.png`);
      });
    });
    this.root.querySelectorAll("[data-run-bench]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const spec = BENCHMARK_SPECS.find((b) => b.id === btn.dataset.runBench);
        if (!spec) return;
        this.selectedDatasetId = spec.datasetId;
        this.shiftConfig.shiftType = spec.shiftType;
        this.shiftConfig.severity = spec.severity;
        this.counterfactualFeatureIndex = this.activeDataset.spuriousFeatureIndex ?? 0;
        this.activeSection = "generalization";
        void this.runPipeline(true);
      });
    });
    this.root.querySelector("#btn-run-qa")?.addEventListener("click", () => {
      this.verificationResults = runVerificationSuite();
      this.render();
    });
    this.root.querySelector("#btn-clear-history")?.addEventListener("click", async () => {
      await clearExperimentRecords();
      this.historyRecords = [];
      this.render();
    });
    this.root.querySelectorAll("[data-load-exp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = this.historyRecords.find((h) => h.experimentId === btn.dataset.loadExp);
        if (found) {
          this.currentRecord = found;
          this.onRecordUpdated(found);
          this.activeSection = "generalization";
          this.render();
        }
      });
    });
  }
  drawVisibleCharts(_isFa) {
    const rec = this.currentRecord;
    const sh = this.currentShifted;
    if (!rec || !sh) return;
    const shiftCanvas = this.root.querySelector("#chart-shift");
    if (shiftCanvas) {
      const featIdx = Math.min(
        this.activeDataset.spuriousFeatureIndex ?? 0,
        (sh.idSamples[0]?.length ?? 1) - 1
      );
      drawDistributionComparisonChart(
        shiftCanvas,
        sh.idSamples.map((r) => r[featIdx]),
        sh.oodSamples.map((r) => r[featIdx]),
        {
          title: `Feature Marginal Shift (${this.activeDataset.featureNames[featIdx] ?? "f0"})`,
          xLabel: "Standardized Feature Value (z-units)",
          yLabel: "Empirical Density",
          datasetId: rec.datasetId,
          experimentId: rec.experimentId,
          metricDef: `Shift=${rec.shiftConfig.shiftType} \xB7 Severity=${rec.shiftConfig.severity.toFixed(2)}`
        }
      );
    }
    const cfCanvas = this.root.querySelector("#chart-cf");
    if (cfCanvas) {
      drawCounterfactualSweepChart(cfCanvas, rec.counterfactual, {
        title: `Counterfactual Sensitivity Sweep (${rec.counterfactual.targetFeatureName})`,
        xLabel: "Perturbation Delta (\u0394x_j)",
        yLabel: "Probability / Flip Rate",
        datasetId: rec.datasetId,
        experimentId: rec.experimentId,
        metricDef: "Model-level input sweep; non-causal estimator probe"
      });
    }
    const repCanvas = this.root.querySelector("#chart-rep");
    if (repCanvas) {
      drawRepresentationProjectionChart(repCanvas, rec.representation.points, {
        title: `Hidden Representation Projection (${rec.representation.method.toUpperCase()})`,
        xLabel: "Component 1 (arb. units)",
        yLabel: "Component 2 (arb. units)",
        datasetId: rec.datasetId,
        experimentId: rec.experimentId,
        metricDef: `CKA=${rec.representation.ckaInputVsHidden.toFixed(3)} \xB7 MMD\xB2=${rec.representation.mmdSquaredIdVsOod.toFixed(3)}`
      });
    }
    const robustCanvas = this.root.querySelector("#chart-robust");
    if (robustCanvas) {
      drawRobustnessCurveChart(robustCanvas, rec.evaluation.robustnessCurve, {
        title: "Robustness Degradation & ECE Across Shift Severities",
        xLabel: "Shift Severity (0.0 = ID, 1.0 = Max Shift)",
        yLabel: "Accuracy / ECE [0..1]",
        datasetId: rec.datasetId,
        experimentId: rec.experimentId,
        metricDef: `AURC=${rec.evaluation.aurc.toFixed(4)} \xB7 95% Bootstrap CI`
      });
    }
    const calCanvas = this.root.querySelector("#chart-cal");
    if (calCanvas) {
      drawCalibrationCurveChart(
        calCanvas,
        rec.evaluation.idMetrics.calibrationBins,
        rec.evaluation.oodMetrics.calibrationBins,
        {
          title: "Reliability Calibration Diagram (ID vs. OOD)",
          xLabel: "Mean Predicted Confidence",
          yLabel: "Empirical Accuracy",
          datasetId: rec.datasetId,
          experimentId: rec.experimentId,
          metricDef: `ID ECE=${rec.evaluation.idMetrics.ece.toFixed(3)} \xB7 OOD ECE=${rec.evaluation.oodMetrics.ece.toFixed(3)}`
        }
      );
    }
    const statsCanvas = this.root.querySelector("#chart-stats");
    if (statsCanvas) {
      drawStatisticalUncertaintyChart(
        statsCanvas,
        rec.statistics,
        rec.evaluation.idMetrics,
        rec.evaluation.oodMetrics,
        {
          title: "Bootstrap 95% Confidence Intervals (ID, OOD, Gap)",
          xLabel: "Metric Value [Proportion]",
          yLabel: "Estimator Split",
          datasetId: rec.datasetId,
          experimentId: rec.experimentId,
          metricDef: `B=${rec.statistics.bootstrapResamples} resamples \xB7 Perm p=${rec.statistics.permutationTest.pValue.toExponential(2)}`
        }
      );
    }
  }
}
export {
  LabWorkbench
};
