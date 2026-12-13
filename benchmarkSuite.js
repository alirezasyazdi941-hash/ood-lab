const BENCHMARK_SPECS = [
  {
    id: "bench-spurious-shortcut",
    name: "BM-01: Spurious Background Shortcut",
    nameFa: "BM-01: \u0645\u06CC\u0627\u0646\u200C\u0628\u0631 \u0647\u0645\u0628\u0633\u062A\u06AF\u06CC \u06A9\u0627\u0630\u0628 \u067E\u0633\u200C\u0632\u0645\u06CC\u0646\u0647",
    datasetId: "syn-spurious-manifold-v1",
    shiftType: "environment",
    severity: 0.8,
    objective: "Detect model reliance on high-SNR spurious cue under minority group inversion.",
    objectiveFa: "\u062A\u0634\u062E\u06CC\u0635 \u0627\u062A\u06A9\u0627\u06CC \u0645\u062F\u0644 \u0628\u0647 \u0646\u0634\u0627\u0646\u0647 \u06A9\u0627\u0630\u0628 \u067E\u0633\u200C\u0632\u0645\u06CC\u0646\u0647 \u062F\u0631 \u0645\u0648\u0627\u062C\u0647\u0647 \u0628\u0627 \u0648\u0627\u0631\u0648\u0646\u0647\u200C\u0634\u062F\u0646 \u06AF\u0631\u0648\u0647 \u0627\u0642\u0644\u06CC\u062A.",
    baselineDefinition: "In-Distribution Majority Aligned Group (G0) accuracy & calibration.",
    baselineDefinitionFa: "\u062F\u0642\u062A \u0648 \u06A9\u0627\u0644\u06CC\u0628\u0631\u0627\u0633\u06CC\u0648\u0646 \u0631\u0648\u06CC \u06AF\u0631\u0648\u0647 \u0647\u0645\u200C\u0633\u0648 \u062F\u0631\u0648\u0646\u200C\u062A\u0648\u0632\u06CC\u0639 (G0).",
    expectedOutputSchema: "ExperimentRecord v1.0.0 (ShortcutAnalysisResult + EvaluationResult)",
    reproducibilityNotes: "Fixed seed=42, deterministic Mulberry32 PRNG, 70/30 z-score split.",
    limitations: "Synthetic 5D tabular manifold; linear/MLP capacity only.",
    limitationsFa: "\u0645\u0646\u06CC\u0641\u0648\u0644\u062F \u062C\u062F\u0648\u0644\u06CC \u06F5\u0628\u0639\u062F\u06CC \u0645\u0635\u0646\u0648\u0639\u06CC\u061B \u0645\u062D\u062F\u0648\u062F \u0628\u0647 \u0645\u062F\u0644\u200C\u0647\u0627\u06CC \u062E\u0637\u06CC \u0648 MLP \u0633\u0628\u06A9."
  },
  {
    id: "bench-domain-rotation",
    name: "BM-02: Nonlinear Domain Rotation Shift",
    nameFa: "BM-02: \u062A\u063A\u06CC\u06CC\u0631 \u062F\u0627\u0645\u0646\u0647 \u0686\u0631\u062E\u0634\u06CC \u063A\u06CC\u0631\u062E\u0637\u06CC",
    datasetId: "syn-two-moons-v1",
    shiftType: "domain",
    severity: 0.7,
    objective: "Quantify curved decision boundary collapse and representation drift under manifold rotation.",
    objectiveFa: "\u0633\u0646\u062C\u0634 \u0641\u0631\u0648\u067E\u0627\u0634\u06CC \u0645\u0631\u0632 \u062A\u0635\u0645\u06CC\u0645 \u063A\u06CC\u0631\u062E\u0637\u06CC \u0648 \u0631\u0627\u0646\u0634 \u0628\u0627\u0632\u0646\u0645\u0627\u06CC\u06CC \u062A\u062D\u062A \u0686\u0631\u062E\u0634 \u0645\u0646\u06CC\u0641\u0648\u0644\u062F.",
    baselineDefinition: "Unrotated Two-Moons ID evaluation split.",
    baselineDefinitionFa: "\u0627\u0631\u0632\u06CC\u0627\u0628\u06CC \u062F\u0631\u0648\u0646\u200C\u062A\u0648\u0632\u06CC\u0639 \u0647\u0644\u0627\u0644\u200C\u0647\u0627\u06CC \u0628\u062F\u0648\u0646 \u0686\u0631\u062E\u0634.",
    expectedOutputSchema: "ExperimentRecord v1.0.0 (RepresentationAnalysisResult + RobustnessCurve)",
    reproducibilityNotes: "Fixed seed=42, rotationAngleDeg=55, 6-level severity sweep.",
    limitations: "Low-dimensional 4D geometry; does not represent high-res image convolutions.",
    limitationsFa: "\u0647\u0646\u062F\u0633\u0647 \u06F4\u0628\u0639\u062F\u06CC \u06A9\u0645\u200C\u0628\u0639\u062F\u061B \u0646\u0645\u0627\u06CC\u0646\u062F\u0647 \u0634\u0628\u06A9\u0647\u200C\u0647\u0627\u06CC \u067E\u06CC\u0686\u0634\u06CC \u062A\u0635\u0648\u06CC\u0631 \u0628\u0627 \u0648\u0636\u0648\u062D \u0628\u0627\u0644\u0627 \u0646\u06CC\u0633\u062A."
  },
  {
    id: "bench-noise-calibration",
    name: "BM-03: Gaussian Noise & Calibration Drift",
    nameFa: "BM-03: \u0646\u0648\u06CC\u0632 \u06AF\u0627\u0648\u0633\u06CC \u0648 \u0631\u0627\u0646\u0634 \u06A9\u0627\u0644\u06CC\u0628\u0631\u0627\u0633\u06CC\u0648\u0646",
    datasetId: "syn-gaussian-6d-v1",
    shiftType: "noise",
    severity: 0.75,
    objective: "Measure overconfidence (ECE/MCE/NLL) under progressive isotropic noise injection.",
    objectiveFa: "\u0627\u0646\u062F\u0627\u0632\u0647\u200C\u06AF\u06CC\u0631\u06CC \u0628\u06CC\u0634\u200C\u0627\u0637\u0645\u06CC\u0646\u0627\u0646\u06CC (ECE/MCE/NLL) \u062A\u062D\u062A \u062A\u0632\u0631\u06CC\u0642 \u0641\u0632\u0627\u06CC\u0646\u062F\u0647 \u0646\u0648\u06CC\u0632 \u0647\u0645\u0633\u0627\u0646\u200C\u06AF\u0631\u062F.",
    baselineDefinition: "Zero-noise ID split ECE and Brier Score.",
    baselineDefinitionFa: "\u062E\u0637\u0627\u06CC ECE \u0648 \u0627\u0645\u062A\u06CC\u0627\u0632 \u0628\u0631\u0627\u06CC\u0631 \u062F\u0631 \u062D\u0627\u0644\u062A \u0628\u062F\u0648\u0646 \u0646\u0648\u06CC\u0632 \u062F\u0631\u0648\u0646\u200C\u062A\u0648\u0632\u06CC\u0639.",
    expectedOutputSchema: "ExperimentRecord v1.0.0 (DomainMetrics + CalibrationBins)",
    reproducibilityNotes: "Fixed seed=42, noiseStd=0.9, 10-bin calibration histogram.",
    limitations: "Assumes additive Gaussian noise; real sensor noise may be structured.",
    limitationsFa: "\u0641\u0631\u0636 \u0646\u0648\u06CC\u0632 \u06AF\u0627\u0648\u0633\u06CC \u062C\u0645\u0639\u200C\u0634\u0648\u0646\u062F\u0647 \u062F\u0627\u0631\u062F\u061B \u0646\u0648\u06CC\u0632 \u0648\u0627\u0642\u0639\u06CC \u062D\u0633\u06AF\u0631\u0647\u0627 \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u062F \u0633\u0627\u062E\u062A\u0627\u0631\u0645\u0646\u062F \u0628\u0627\u0634\u062F."
  },
  {
    id: "bench-feature-corruption",
    name: "BM-04: Structured Feature Corruption",
    nameFa: "BM-04: \u0641\u0633\u0627\u062F \u0633\u0627\u062E\u062A\u0627\u0631\u0645\u0646\u062F \u0648\u06CC\u0698\u06AF\u06CC\u200C\u0647\u0627",
    datasetId: "syn-gaussian-6d-v1",
    shiftType: "corruption",
    severity: 0.65,
    objective: "Evaluate robustness to feature dropout/zeroing and heavy outlier impulses.",
    objectiveFa: "\u0627\u0631\u0632\u06CC\u0627\u0628\u06CC \u067E\u0627\u06CC\u062F\u0627\u0631\u06CC \u062F\u0631 \u0628\u0631\u0627\u0628\u0631 \u062D\u0630\u0641 \u0648\u06CC\u0698\u06AF\u06CC \u0648 \u0645\u0642\u0627\u062F\u06CC\u0631 \u067E\u0631\u062A \u0636\u0631\u0628\u0647\u200C\u0627\u06CC.",
    baselineDefinition: "Uncorrupted 6D Gaussian ID test set.",
    baselineDefinitionFa: "\u0645\u062C\u0645\u0648\u0639\u0647 \u0622\u0632\u0645\u0648\u0646 \u06AF\u0627\u0648\u0633\u06CC \u06F6\u0628\u0639\u062F\u06CC \u0628\u062F\u0648\u0646 \u0641\u0633\u0627\u062F.",
    expectedOutputSchema: "ExperimentRecord v1.0.0 (RobustnessCurve + AURC)",
    reproducibilityNotes: "Fixed seed=42, corruptionRate=0.45.",
    limitations: "Independent per-cell corruption mask.",
    limitationsFa: "\u0645\u0627\u0633\u06A9 \u0641\u0633\u0627\u062F \u0645\u0633\u062A\u0642\u0644 \u0628\u0631\u0627\u06CC \u0647\u0631 \u0633\u0644\u0648\u0644 \u0627\u0639\u0645\u0627\u0644 \u0645\u06CC\u200C\u0634\u0648\u062F."
  },
  {
    id: "bench-regression-extrap",
    name: "BM-05: Continuous Covariate Extrapolation",
    nameFa: "BM-05: \u0628\u0631\u0648\u0646\u200C\u06CC\u0627\u0628\u06CC \u067E\u06CC\u0648\u0633\u062A\u0647 \u0647\u0645\u200C\u0645\u062A\u063A\u06CC\u0631",
    datasetId: "syn-regression-extrap-v1",
    shiftType: "covariate",
    severity: 0.8,
    objective: "Test RMSE and R\xB2 degradation when continuous inputs drift outside training support.",
    objectiveFa: "\u0622\u0632\u0645\u0648\u0646 \u0627\u0641\u062A RMSE \u0648 R\xB2 \u0647\u0646\u06AF\u0627\u0645 \u062E\u0631\u0648\u062C \u0648\u0631\u0648\u062F\u06CC\u200C\u0647\u0627\u06CC \u067E\u06CC\u0648\u0633\u062A\u0647 \u0627\u0632 \u062A\u06A9\u06CC\u0647\u200C\u06AF\u0627\u0647 \u0622\u0645\u0648\u0632\u0634.",
    baselineDefinition: "Central support ID RMSE and MAE.",
    baselineDefinitionFa: "\u062E\u0637\u0627\u06CC RMSE \u0648 MAE \u062F\u0631 \u062A\u06A9\u06CC\u0647\u200C\u06AF\u0627\u0647 \u0645\u0631\u06A9\u0632\u06CC \u062F\u0631\u0648\u0646\u200C\u062A\u0648\u0632\u06CC\u0639.",
    expectedOutputSchema: "ExperimentRecord v1.0.0 (TaskType=regression)",
    reproducibilityNotes: "Fixed seed=42, Ridge linear estimator.",
    limitations: "Continuous regression disables binary confusion matrix.",
    limitationsFa: "\u062F\u0631 \u0631\u06AF\u0631\u0633\u06CC\u0648\u0646 \u067E\u06CC\u0648\u0633\u062A\u0647 \u0645\u0627\u062A\u0631\u06CC\u0633 \u062F\u0631\u0647\u0645\u200C\u0631\u06CC\u062E\u062A\u06AF\u06CC \u062F\u0648\u062F\u0648\u06CC\u06CC \u0645\u0648\u0636\u0648\u0639\u06CC\u062A \u0646\u062F\u0627\u0631\u062F."
  },
  {
    id: "bench-rep-stability",
    name: "BM-06: Representation CKA & MMD\xB2 Stability",
    nameFa: "BM-06: \u067E\u0627\u06CC\u062F\u0627\u0631\u06CC \u0628\u0627\u0632\u0646\u0645\u0627\u06CC\u06CC \u0628\u0627 CKA \u0648 MMD\xB2",
    datasetId: "syn-spurious-manifold-v1",
    shiftType: "perturbation",
    severity: 0.6,
    objective: "Track layer-wise Linear CKA, RBF MMD\xB2, and domain separability AUC across H1/H2.",
    objectiveFa: "\u0631\u062F\u06CC\u0627\u0628\u06CC CKA \u062E\u0637\u06CC\u060C MMD\xB2 \u0648 AUC \u062A\u0641\u06A9\u06CC\u06A9 \u062F\u0627\u0645\u0646\u0647 \u062F\u0631 \u0644\u0627\u06CC\u0647\u200C\u0647\u0627\u06CC \u067E\u0646\u0647\u0627\u0646 H1 \u0648 H2.",
    baselineDefinition: "Input Space (X) vs Hidden Layer 1 & 2 stability.",
    baselineDefinitionFa: "\u067E\u0627\u06CC\u062F\u0627\u0631\u06CC \u0641\u0636\u0627\u06CC \u0648\u0631\u0648\u062F\u06CC \u062F\u0631 \u0645\u0642\u0627\u06CC\u0633\u0647 \u0628\u0627 \u0644\u0627\u06CC\u0647\u200C\u0647\u0627\u06CC \u067E\u0646\u0647\u0627\u0646 \u06F1 \u0648 \u06F2.",
    expectedOutputSchema: "ExperimentRecord v1.0.0 (LayerComparisonMetric[])",
    reproducibilityNotes: "Fixed seed=42, MLP hiddenDim=10.",
    limitations: "Shallow 2-hidden-layer MLP architecture.",
    limitationsFa: "\u0645\u0639\u0645\u0627\u0631\u06CC \u0634\u0628\u06A9\u0647 \u0639\u0635\u0628\u06CC \u062F\u0648 \u0644\u0627\u06CC\u0647 \u067E\u0646\u0647\u0627\u0646 \u06A9\u0645\u200C\u0639\u0645\u0642."
  }
];
const MODULE_STATUS_MATRIX = [
  {
    id: "m01",
    code: "Module 01",
    nameEn: "Controlled Distribution Shift Generator",
    nameFa: "\u0645\u0648\u0644\u062F \u062A\u063A\u06CC\u06CC\u0631 \u062A\u0648\u0632\u06CC\u0639 \u06A9\u0646\u062A\u0631\u0644\u200C\u0634\u062F\u0647",
    status: "implemented_tested",
    limitationsEn: "Tabular/vector numeric spaces; no raw image/audio tensor synthesis.",
    limitationsFa: "\u0645\u062D\u062F\u0648\u062F \u0628\u0647 \u0641\u0636\u0627\u0647\u0627\u06CC \u062C\u062F\u0648\u0644\u06CC/\u0628\u0631\u062F\u0627\u0631\u06CC \u0639\u062F\u062F\u06CC\u061B \u0628\u062F\u0648\u0646 \u0633\u0646\u062A\u0632 \u0645\u0633\u062A\u0642\u06CC\u0645 \u062A\u0635\u0648\u06CC\u0631 \u06CC\u0627 \u0635\u0648\u062A \u062E\u0627\u0645."
  },
  {
    id: "m02",
    code: "Module 02",
    nameEn: "Shortcut Learning Detector",
    nameFa: "\u0622\u0634\u06A9\u0627\u0631\u0633\u0627\u0632 \u06CC\u0627\u062F\u06AF\u06CC\u0631\u06CC \u0645\u06CC\u0627\u0646\u200C\u0628\u0631",
    status: "implemented_tested",
    limitationsEn: "Requires feature-level perturbations or known subgroup tags.",
    limitationsFa: "\u0646\u06CC\u0627\u0632\u0645\u0646\u062F \u0645\u062F\u0627\u062E\u0644\u0647 \u062F\u0631 \u0633\u0637\u062D \u0648\u06CC\u0698\u06AF\u06CC\u200C\u0647\u0627 \u06CC\u0627 \u0628\u0631\u0686\u0633\u0628 \u0632\u06CC\u0631\u06AF\u0631\u0648\u0647\u200C\u0647\u0627 \u0627\u0633\u062A."
  },
  {
    id: "m03",
    code: "Module 03",
    nameEn: "Counterfactual Intervention Engine",
    nameFa: "\u0645\u0648\u062A\u0648\u0631 \u0645\u062F\u0627\u062E\u0644\u0647 \u062E\u0644\u0627\u0641 \u0648\u0627\u0642\u0639",
    status: "implemented_tested",
    limitationsEn: "Probes model decision function f(x), not a structural causal graph.",
    limitationsFa: "\u062A\u0627\u0628\u0639 \u062A\u0635\u0645\u06CC\u0645 \u0645\u062F\u0644 \u0631\u0627 \u0645\u06CC\u200C\u06A9\u0627\u0648\u062F \u0648 \u062C\u0627\u06CC\u06AF\u0632\u06CC\u0646 \u06AF\u0631\u0627\u0641 \u0639\u0644\u0651\u06CC \u0633\u0627\u062E\u062A\u0627\u0631\u06CC \u0646\u06CC\u0633\u062A."
  },
  {
    id: "m04",
    code: "Module 04",
    nameEn: "Representation Analyzer (PCA / t-SNE / kNN-UMAP / CKA / MMD\xB2)",
    nameFa: "\u062A\u062D\u0644\u06CC\u0644\u200C\u06AF\u0631 \u0628\u0627\u0632\u0646\u0645\u0627\u06CC\u06CC\u200C\u0647\u0627",
    status: "implemented_tested",
    limitationsEn: "t-SNE and kNN graph layout capped at N<=276 points for smooth browser frame times; UMAP uses simplified fuzzy kNN graph rather than full spectral initialization.",
    limitationsFa: "\u0646\u06AF\u0627\u0634\u062A\u200C\u0647\u0627\u06CC \u063A\u06CC\u0631\u062E\u0637\u06CC \u0628\u0631\u0627\u06CC \u062D\u0641\u0638 \u0646\u0631\u062E \u0641\u0631\u06CC\u0645 \u0645\u0631\u0648\u0631\u06AF\u0631 \u0628\u0647 \u06F2\u06F7\u06F6 \u0646\u0642\u0637\u0647 \u0645\u062D\u062F\u0648\u062F \u0634\u062F\u0647\u200C\u0627\u0646\u062F."
  },
  {
    id: "m05",
    code: "Module 05",
    nameEn: "Generalization & Calibration Explorer",
    nameFa: "\u0631\u0635\u062F\u062E\u0627\u0646\u0647 \u062A\u0639\u0645\u06CC\u0645\u200C\u067E\u0630\u06CC\u0631\u06CC \u0648 \u06A9\u0627\u0644\u06CC\u0628\u0631\u0627\u0633\u06CC\u0648\u0646",
    status: "implemented_tested",
    limitationsEn: "Classification calibration metrics target binary/scalar confidence outputs.",
    limitationsFa: "\u0645\u0639\u06CC\u0627\u0631\u0647\u0627\u06CC \u06A9\u0627\u0644\u06CC\u0628\u0631\u0627\u0633\u06CC\u0648\u0646 \u0628\u0631\u0627\u06CC \u062E\u0631\u0648\u062C\u06CC\u200C\u0647\u0627\u06CC \u062F\u0648\u062F\u0648\u06CC\u06CC/\u0627\u062D\u062A\u0645\u0627\u0644 \u0627\u0633\u06A9\u0627\u0644\u0631 \u0637\u0631\u0627\u062D\u06CC \u0634\u062F\u0647\u200C\u0627\u0646\u062F."
  },
  {
    id: "m06",
    code: "Module 06",
    nameEn: "Scientific Evidence & Statistical Inference Engine",
    nameFa: "\u0645\u0648\u062A\u0648\u0631 \u0634\u0648\u0627\u0647\u062F \u0639\u0644\u0645\u06CC \u0648 \u0627\u0633\u062A\u0646\u062A\u0627\u062C \u0622\u0645\u0627\u0631\u06CC",
    status: "implemented_tested",
    limitationsEn: "Monte Carlo p-values have finite resolution 1/(R+1); Welch p uses normal/Satterthwaite approximation.",
    limitationsFa: "\u0645\u0642\u0627\u062F\u06CC\u0631 p \u062C\u0627\u06CC\u06AF\u0634\u062A\u06CC \u062F\u0627\u0631\u0627\u06CC \u062A\u0641\u06A9\u06CC\u06A9\u200C\u067E\u0630\u06CC\u0631\u06CC \u0645\u062D\u062F\u0648\u062F 1/(R+1) \u0647\u0633\u062A\u0646\u062F."
  },
  {
    id: "ext",
    code: "Adapters",
    nameEn: "External Model Runners (Scikit-learn / PyTorch / TF / ONNX)",
    nameFa: "\u0631\u0627\u0628\u0637 \u0645\u062F\u0644\u200C\u0647\u0627\u06CC \u062E\u0627\u0631\u062C\u06CC",
    status: "partially_implemented",
    limitationsEn: "Documented input/output JSON contracts & precomputed ingestion implemented; direct Python/CUDA runtime execution requires external bridge.",
    limitationsFa: "\u0642\u0631\u0627\u0631\u062F\u0627\u062F JSON \u0648 \u0648\u0631\u0648\u062F \u062E\u0631\u0648\u062C\u06CC \u0622\u0645\u0627\u062F\u0647 \u0627\u0633\u062A\u061B \u0627\u062C\u0631\u0627\u06CC \u0645\u0633\u062A\u0642\u06CC\u0645 \u067E\u0627\u06CC\u062A\u0648\u0646 \u0646\u06CC\u0627\u0632\u0645\u0646\u062F \u067E\u0644 \u062E\u0627\u0631\u062C\u06CC \u0627\u0633\u062A."
  }
];
export {
  BENCHMARK_SPECS,
  MODULE_STATUS_MATRIX
};
