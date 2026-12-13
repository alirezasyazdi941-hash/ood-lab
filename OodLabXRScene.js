import {THREE} from "./vendor.js";
import {RoomEnvironment} from "./vendor.js";
import {xb} from "./vendor.js";
import { i18n } from "./translations.js";
const MAX_POINTS_PER_DOMAIN = 140;
const MAX_TRAJECTORY_LINES = 60;
const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
class OodLabXRScene extends xb.Script {
  constructor(callbacks = {}) {
    super();
    this.apparatusGroup = new THREE.Group();
    this.disposables = [];
    this.currentRecord = null;
    this.targetSeverity = 0.65;
    this.currentSeverity = 0.65;
    this.targetGap = 0.25;
    this.currentGap = 0.25;
    this.elapsed = 0;
    this.callbacks = callbacks;
    this.name = "OOD-Lab Scientific Apparatus";
  }
  init() {
    const scene = xb.core.scene;
    scene.background = new THREE.Color(197898);
    scene.fog = new THREE.FogExp2(197898, 0.085);
    if (xb.core.renderer && "getContext" in xb.core.renderer) {
      try {
        const pmrem = new THREE.PMREMGenerator(xb.core.renderer);
        this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = this.envMap;
        pmrem.dispose();
        this.disposables.push(this.envMap);
      } catch {
      }
    }
    this.setupLighting();
    this.buildScientificApparatus();
    this.buildManifoldVisualizers();
    this.buildSpatialControlCard();
    this.apparatusGroup.position.set(0.28, 1.38, -1.55);
    this.add(this.apparatusGroup);
  }
  setupLighting() {
    const hemi = new THREE.HemisphereLight(10208511, 725024, 1.35);
    const keyLight = new THREE.DirectionalLight(15660799, 2.8);
    keyLight.position.set(3.5, 5, 2.8);
    const rimCyan = new THREE.PointLight(8118527, 4.5, 9, 1.5);
    rimCyan.position.set(-1.6, 2.1, -1.2);
    const rimIridescent = new THREE.PointLight(12625151, 3.8, 9, 1.5);
    rimIridescent.position.set(1.8, 1.1, -2);
    this.add(hemi, keyLight, rimCyan, rimIridescent);
  }
  buildScientificApparatus() {
    const chromeMat = new THREE.MeshPhysicalMaterial({
      color: 13227754,
      metalness: 0.96,
      roughness: 0.14,
      anisotropy: 0.8,
      clearcoat: 0.6
    });
    const iridMat = new THREE.MeshPhysicalMaterial({
      color: 1450552,
      metalness: 0.88,
      roughness: 0.18,
      iridescence: 1,
      iridescenceIOR: 1.45,
      iridescenceThicknessRange: [140, 520],
      clearcoat: 1
    });
    const prismMat = new THREE.MeshPhysicalMaterial({
      color: 9099519,
      metalness: 0.1,
      roughness: 0.08,
      iridescence: 0.9,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    const outerGeo = new THREE.TorusGeometry(0.68, 8e-3, 24, 128);
    this.outerRing = new THREE.Mesh(outerGeo, chromeMat);
    this.outerRing.xb = { pointerEvents: "none" };
    const gimbalGeo = new THREE.TorusGeometry(0.54, 6e-3, 20, 108);
    this.innerGimbal = new THREE.Mesh(gimbalGeo, iridMat);
    this.innerGimbal.rotation.x = Math.PI * 0.28;
    this.innerGimbal.xb = { pointerEvents: "none" };
    const prismGeo = new THREE.IcosahedronGeometry(0.11, 1);
    this.corePrism = new THREE.Mesh(prismGeo, prismMat);
    this.corePrism.xb = { manipulation: true };
    const tickGeo = new THREE.BoxGeometry(3e-3, 0.022, 3e-3);
    const tickMat = new THREE.MeshStandardMaterial({
      color: 9417960,
      metalness: 0.85,
      roughness: 0.25
    });
    const tickCount = 72;
    this.tickMesh = new THREE.InstancedMesh(tickGeo, tickMat, tickCount);
    this.tickMesh.xb = { pointerEvents: "none" };
    for (let i = 0; i < tickCount; i++) {
      const a = i / tickCount * Math.PI * 2;
      const major = i % 6 === 0;
      _dummy.position.set(Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0);
      _dummy.rotation.set(0, 0, a + Math.PI / 2);
      _dummy.scale.set(1, major ? 1.7 : 0.85, 1);
      _dummy.updateMatrix();
      this.tickMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.tickMesh.instanceMatrix.needsUpdate = true;
    const fieldGeo = new THREE.PlaneGeometry(3.2, 3.2, 48, 48);
    fieldGeo.rotateX(-Math.PI / 2);
    const fieldMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      wireframe: true,
      uniforms: {
        uTime: { value: 0 },
        uSeverity: { value: 0.65 },
        uGap: { value: 0.25 }
      },
      vertexShader: `
        uniform float uTime;
        uniform float uSeverity;
        uniform float uGap;
        varying float vElev;
        void main() {
          vec3 pos = position;
          float r = length(pos.xz);
          float wave = sin(r * 5.2 - uTime * 1.1) * cos(pos.x * 2.5 + uTime * 0.4);
          float amp = 0.04 + 0.14 * (uSeverity * 0.65 + uGap * 0.8);
          pos.y += wave * amp * exp(-r * 0.55);
          vElev = pos.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uSeverity;
        varying float vElev;
        void main() {
          vec3 cyan = vec3(0.48, 0.88, 1.0);
          vec3 irid = vec3(0.75, 0.64, 1.0);
          vec3 rose = vec3(0.98, 0.44, 0.52);
          vec3 col = mix(cyan, mix(irid, rose, uSeverity), clamp(abs(vElev) * 6.5, 0.0, 1.0));
          float alpha = 0.16 + clamp(abs(vElev) * 2.4, 0.0, 0.25);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    this.fieldMesh = new THREE.Mesh(fieldGeo, fieldMat);
    this.fieldMesh.position.set(0, -0.78, 0);
    this.fieldMesh.xb = { pointerEvents: "none" };
    const pCount = 260;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const r = 1.1 + Math.random() * 2.8;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.3) * 2.2;
      pPos[i * 3] = Math.cos(theta) * r;
      pPos[i * 3 + 1] = y;
      pPos[i * 3 + 2] = Math.sin(theta) * r;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 10405375,
      size: 0.012,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.ambientParticles = new THREE.Points(pGeo, pMat);
    this.ambientParticles.xb = { pointerEvents: "none" };
    this.apparatusGroup.add(
      this.outerRing,
      this.innerGimbal,
      this.corePrism,
      this.tickMesh,
      this.fieldMesh,
      this.ambientParticles
    );
    this.disposables.push(
      chromeMat,
      iridMat,
      prismMat,
      outerGeo,
      gimbalGeo,
      prismGeo,
      tickGeo,
      tickMat,
      fieldGeo,
      fieldMat,
      pGeo,
      pMat
    );
  }
  buildManifoldVisualizers() {
    const sphereGeo = new THREE.SphereGeometry(0.011, 10, 10);
    const idMat = new THREE.MeshStandardMaterial({
      color: 8118527,
      emissive: 1461859,
      emissiveIntensity: 0.8,
      roughness: 0.2,
      metalness: 0.4
    });
    const oodMat = new THREE.MeshStandardMaterial({
      color: 16478597,
      emissive: 6033698,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.45
    });
    const cfMat = new THREE.MeshStandardMaterial({
      color: 12625151,
      emissive: 3874670,
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.5
    });
    this.idInstanced = new THREE.InstancedMesh(sphereGeo, idMat, MAX_POINTS_PER_DOMAIN);
    this.oodInstanced = new THREE.InstancedMesh(sphereGeo, oodMat, MAX_POINTS_PER_DOMAIN);
    this.cfInstanced = new THREE.InstancedMesh(sphereGeo, cfMat, MAX_POINTS_PER_DOMAIN);
    this.idInstanced.count = 0;
    this.oodInstanced.count = 0;
    this.cfInstanced.count = 0;
    this.idInstanced.frustumCulled = false;
    this.oodInstanced.frustumCulled = false;
    this.cfInstanced.frustumCulled = false;
    this.idInstanced.xb = { pointerEvents: "none" };
    this.oodInstanced.xb = { pointerEvents: "none" };
    this.cfInstanced.xb = { pointerEvents: "none" };
    const lineGeo = new THREE.BufferGeometry();
    const linePositions = new Float32Array(MAX_TRAJECTORY_LINES * 2 * 3);
    lineGeo.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: 12625151,
      transparent: true,
      opacity: 0.36
    });
    this.trajectoryLines = new THREE.LineSegments(lineGeo, lineMat);
    this.trajectoryLines.geometry.setDrawRange(0, 0);
    this.trajectoryLines.frustumCulled = false;
    this.trajectoryLines.xb = { pointerEvents: "none" };
    this.apparatusGroup.add(
      this.idInstanced,
      this.oodInstanced,
      this.cfInstanced,
      this.trajectoryLines
    );
    this.disposables.push(sphereGeo, idMat, oodMat, cfMat, lineGeo, lineMat);
  }
  buildSpatialControlCard() {
    xb.ui.theme = "grayGlass";
    this.titleText = new xb.UIText({
      text: "OOD-LAB SPATIAL MONITOR",
      style: { fontSize: 18, fontWeight: "bold", color: "#7be0ff" }
    });
    this.metricsText = new xb.UIText({
      text: "Awaiting pipeline execution...",
      style: { fontSize: 14, lineHeight: 1.35, whiteSpace: "pre-line", color: "#edf2fa" }
    });
    this.severityLabelText = new xb.UIText({
      text: "Shift Severity: 0.65",
      style: { fontSize: 14, color: "#98a6be" }
    });
    this.severitySlider = new xb.UISlider({
      ariaLabel: "Distribution shift severity",
      min: 0,
      max: 1,
      step: 0.05,
      value: 0.65,
      style: { width: "100%", height: 32 },
      onChange: (val) => {
        this.targetSeverity = val;
        if (this.severityLabelText) {
          this.severityLabelText.text = `Shift Severity: ${val.toFixed(2)}`;
        }
        this.callbacks.onSeverityChanged?.(val);
      }
    });
    this.runBtn = new xb.UIButton({
      label: "Run Diagnostic",
      icon: "science",
      style: { flexGrow: 1 },
      onClick: () => this.callbacks.onRunRequested?.()
    });
    this.langBtn = new xb.UIButton({
      label: "EN / FA",
      icon: "translate",
      style: { flexGrow: 1 },
      onClick: () => this.callbacks.onLanguageToggled?.()
    });
    this.spatialCard = new xb.UICard({
      size: { width: 0.52, height: "auto" },
      manipulation: true,
      edge: true,
      style: {
        flexDirection: "column",
        gap: 10,
        padding: 16
      },
      children: [
        this.titleText,
        this.metricsText,
        this.severityLabelText,
        this.severitySlider,
        new xb.UIPanel({
          style: { width: "100%", flexDirection: "row", gap: 8 },
          children: [this.runBtn, this.langBtn]
        }),
        new xb.UIExitButton()
      ]
    });
    this.spatialCard.position.set(-0.92, 1.36, -1.38);
    this.spatialCard.rotation.y = 0.28;
    this.spatialCard.visible = false;
    this.add(this.spatialCard);
  }
  onXRSessionStarted() {
    if (this.spatialCard) this.spatialCard.visible = true;
    const root = document.getElementById("ood-lab-root");
    if (root) root.style.display = "none";
  }
  onXRSessionEnded() {
    if (this.spatialCard) this.spatialCard.visible = false;
    const root = document.getElementById("ood-lab-root");
    if (root) root.style.display = "flex";
  }
  setSpatialCardVisible(visible) {
    if (this.spatialCard) this.spatialCard.visible = visible;
  }
  /** Sync 3D Manifold geometry and spatial telemetry with the latest ExperimentRecord */
  updateExperiment(record) {
    this.currentRecord = record;
    this.targetSeverity = record.shiftConfig.severity;
    this.targetGap = Math.max(0, Math.min(1, Math.abs(record.evaluation.generalizationGap)));
    if (this.severitySlider) this.severitySlider.value = this.targetSeverity;
    if (this.severityLabelText) {
      this.severityLabelText.text = `Shift Severity: ${this.targetSeverity.toFixed(2)}`;
    }
    if (this.metricsText) {
      const ev = record.evaluation;
      const st = record.statistics;
      this.metricsText.text = `Dataset: ${record.datasetId}
ID Acc: ${(ev.idMetrics.accuracy * 100).toFixed(1)}%  |  OOD Acc: ${(ev.oodMetrics.accuracy * 100).toFixed(1)}%
Gen Gap: ${(ev.generalizationGap * 100).toFixed(1)}pp  |  ECE: ${ev.oodMetrics.ece.toFixed(3)}
Shortcut: ${record.shortcut.overallVulnerabilityScore.toFixed(2)}  |  p=${st.permutationTest.pValue.toExponential(1)}`;
    }
    if (this.titleText) {
      this.titleText.text = i18n.language === "fa" ? "OOD-LAB \xB7 \u067E\u0627\u06CC\u0634 \u0641\u0636\u0627\u06CC\u06CC" : "OOD-LAB \xB7 SPATIAL MONITOR";
    }
    this.populateManifoldInstances(record.representation.points);
  }
  populateManifoldInstances(points) {
    if (!this.idInstanced || !this.oodInstanced || !this.cfInstanced || !this.trajectoryLines) {
      return;
    }
    let maxAbs = 1e-3;
    for (const p of points) {
      maxAbs = Math.max(
        maxAbs,
        Math.abs(p.coords3d[0]),
        Math.abs(p.coords3d[1]),
        Math.abs(p.coords3d[2])
      );
    }
    const scale = 0.42 / maxAbs;
    const idPts = points.filter((p) => p.domain === "id").slice(0, MAX_POINTS_PER_DOMAIN);
    const oodPts = points.filter((p) => p.domain === "ood").slice(0, MAX_POINTS_PER_DOMAIN);
    const cfPts = points.filter((p) => p.domain === "counterfactual").slice(0, MAX_POINTS_PER_DOMAIN);
    const writeInstances = (mesh, list) => {
      mesh.count = list.length;
      for (let i = 0; i < list.length; i++) {
        const pt = list[i];
        _dummy.position.set(
          pt.coords3d[0] * scale,
          pt.coords3d[1] * scale,
          pt.coords3d[2] * scale
        );
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(pt.correct ? 1 : 1.35);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    writeInstances(this.idInstanced, idPts);
    writeInstances(this.oodInstanced, oodPts);
    writeInstances(this.cfInstanced, cfPts);
    const pairCount = Math.min(idPts.length, oodPts.length, MAX_TRAJECTORY_LINES);
    const attr = this.trajectoryLines.geometry.getAttribute("position");
    for (let i = 0; i < pairCount; i++) {
      _vecA.set(
        idPts[i].coords3d[0] * scale,
        idPts[i].coords3d[1] * scale,
        idPts[i].coords3d[2] * scale
      );
      _vecB.set(
        oodPts[i].coords3d[0] * scale,
        oodPts[i].coords3d[1] * scale,
        oodPts[i].coords3d[2] * scale
      );
      attr.setXYZ(i * 2, _vecA.x, _vecA.y, _vecA.z);
      attr.setXYZ(i * 2 + 1, _vecB.x, _vecB.y, _vecB.z);
    }
    attr.needsUpdate = true;
    this.trajectoryLines.geometry.setDrawRange(0, pairCount * 2);
  }
  update() {
    const dt = Math.min(0.05, xb.getDeltaTime() || 0.016);
    this.elapsed += dt;
    const dampFactor = 1 - Math.exp(-5 * dt);
    this.currentSeverity += (this.targetSeverity - this.currentSeverity) * dampFactor;
    this.currentGap += (this.targetGap - this.currentGap) * dampFactor;
    if (this.outerRing) {
      this.outerRing.rotation.z += dt * 0.08;
      this.outerRing.rotation.y = Math.sin(this.elapsed * 0.25) * 0.14;
    }
    if (this.innerGimbal) {
      this.innerGimbal.rotation.y += dt * (0.2 + this.currentSeverity * 0.35);
      this.innerGimbal.rotation.x = Math.PI * 0.28 + Math.cos(this.elapsed * 0.4) * 0.12;
    }
    if (this.corePrism) {
      this.corePrism.rotation.y -= dt * 0.45;
      this.corePrism.rotation.x += dt * 0.22;
    }
    if (this.idInstanced && this.oodInstanced && this.cfInstanced && this.trajectoryLines) {
      const slowSpin = dt * 0.12;
      this.idInstanced.rotation.y += slowSpin;
      this.oodInstanced.rotation.y += slowSpin;
      this.cfInstanced.rotation.y += slowSpin;
      this.trajectoryLines.rotation.y += slowSpin;
    }
    if (this.fieldMesh) {
      this.fieldMesh.material.uniforms.uTime.value = this.elapsed;
      this.fieldMesh.material.uniforms.uSeverity.value = this.currentSeverity;
      this.fieldMesh.material.uniforms.uGap.value = this.currentGap;
    }
    if (this.ambientParticles) {
      this.ambientParticles.rotation.y -= dt * 0.03;
    }
  }
  dispose() {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
  }
}
export {
  OodLabXRScene
};
