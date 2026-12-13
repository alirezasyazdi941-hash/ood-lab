import {xb} from "./vendor.js";
import { i18n } from "./translations.js";
import { LabWorkbench } from "./LabWorkbench.js";
import { requestPersistentStorage } from "./experimentRegistry.js";
import { OodLabXRScene } from "./OodLabXRScene.js";
document.addEventListener("DOMContentLoaded", () => {
  void requestPersistentStorage();
  const root = document.getElementById("ood-lab-root");
  if (!root) {
    throw new Error("Missing #ood-lab-root mount element.");
  }
  let workbench = null;
  const xrScene = new OodLabXRScene({
    onSeverityChanged: (sev) => workbench?.setSeverityFromXR(sev),
    onRunRequested: () => void workbench?.runPipeline(true),
    onLanguageToggled: () => i18n.toggle()
  });
  workbench = new LabWorkbench(root, (record) => {
    xrScene.updateExperiment(record);
  });
  const options = new xb.Options();
  options.enableVR();
  options.enableReticles();
  options.xrButton.showEnterSimulatorButton = true;
  options.setAppTitle("OOD-Lab");
  options.setAppDescription(
    "Out-of-Distribution Diagnostic & Generalization Laboratory"
  );
  xb.add(xrScene);
  void xb.init(options);
});
