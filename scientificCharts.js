function setupCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(320, rect.width || 640);
  const h = Math.max(200, rect.height || 250);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#03050b";
  ctx.fillRect(0, 0, w, h);
  return { ctx, w, h };
}
function drawAxesAndMeta(ctx, w, h, pad, meta) {
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;
  ctx.strokeStyle = "rgba(210, 224, 248, 0.08)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + ph * i / 4;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();
    const x = pad.l + pw * i / 4;
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(210, 224, 248, 0.35)";
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, pad.t + ph);
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.stroke();
  ctx.fillStyle = "#edf2fa";
  ctx.font = '500 11px "IBM Plex Mono", monospace';
  ctx.textAlign = "left";
  ctx.fillText(meta.title, pad.l, 16);
  ctx.fillStyle = "#6f7f99";
  ctx.font = '400 9.5px "IBM Plex Mono", monospace';
  ctx.textAlign = "right";
  ctx.fillText(`${meta.datasetId} \xB7 ${meta.experimentId}`, w - pad.r, 16);
  ctx.fillStyle = "#98a6be";
  ctx.font = '400 10px "IBM Plex Mono", monospace';
  ctx.textAlign = "center";
  ctx.fillText(meta.xLabel, pad.l + pw / 2, h - 8);
  ctx.save();
  ctx.translate(14, pad.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(meta.yLabel, 0, 0);
  ctx.restore();
  ctx.fillStyle = "#5d6c86";
  ctx.font = '400 9px "IBM Plex Mono", monospace';
  ctx.textAlign = "left";
  ctx.fillText(meta.metricDef, pad.l, 28);
  return { pw, ph };
}
function drawDistributionComparisonChart(canvas, idValues, oodValues, meta) {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, w, h } = setup;
  const pad = { l: 54, r: 22, t: 38, b: 36 };
  const { pw, ph } = drawAxesAndMeta(ctx, w, h, pad, meta);
  const all = [...idValues, ...oodValues];
  if (all.length === 0) return;
  let minV = Math.min(...all);
  let maxV = Math.max(...all);
  if (maxV - minV < 1e-4) {
    minV -= 1;
    maxV += 1;
  }
  const bins = 20;
  const buildHist = (vals) => {
    const counts = new Array(bins).fill(0);
    for (const v of vals) {
      const idx = Math.min(bins - 1, Math.max(0, Math.floor((v - minV) / (maxV - minV) * bins)));
      counts[idx]++;
    }
    return counts.map((c) => c / Math.max(1, vals.length));
  };
  const hId = buildHist(idValues);
  const hOod = buildHist(oodValues);
  const maxDensity = Math.max(0.05, ...hId, ...hOod);
  const drawCurve = (hist, color, dashed) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    if (dashed) ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let i = 0; i < bins; i++) {
      const x = pad.l + (i + 0.5) / bins * pw;
      const y = pad.t + ph - hist[i] / maxDensity * (ph - 8);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
    for (let i = 0; i < bins; i++) {
      const x = pad.l + (i + 0.5) / bins * pw;
      const y = pad.t + ph - hist[i] / maxDensity * (ph - 8);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawCurve(hId, "#7be0ff", false);
  drawCurve(hOod, "#fb7185", true);
  ctx.fillStyle = "#7e8da6";
  ctx.font = '400 9.5px "IBM Plex Mono", monospace';
  ctx.textAlign = "center";
  for (let i = 0; i <= 4; i++) {
    const val = minV + (maxV - minV) * i / 4;
    ctx.fillText(val.toFixed(2), pad.l + pw * i / 4, pad.t + ph + 14);
  }
  ctx.textAlign = "right";
  for (let i = 0; i <= 2; i++) {
    const d = maxDensity * i / 2;
    ctx.fillText(d.toFixed(2), pad.l - 6, pad.t + ph - ph * i / 2 + 3);
  }
  ctx.textAlign = "left";
  ctx.fillStyle = "#7be0ff";
  ctx.fillText("\u25CF ID Density", pad.l + pw - 160, pad.t + 14);
  ctx.fillStyle = "#fb7185";
  ctx.fillText("\u25CF OOD Density", pad.l + pw - 82, pad.t + 14);
}
function drawRepresentationProjectionChart(canvas, points, meta) {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, w, h } = setup;
  const pad = { l: 52, r: 22, t: 38, b: 36 };
  const { pw, ph } = drawAxesAndMeta(ctx, w, h, pad, meta);
  if (points.length === 0) return;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.coords2d[0] < minX) minX = p.coords2d[0];
    if (p.coords2d[0] > maxX) maxX = p.coords2d[0];
    if (p.coords2d[1] < minY) minY = p.coords2d[1];
    if (p.coords2d[1] > maxY) maxY = p.coords2d[1];
  }
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const toCanvas = (pt) => [
    pad.l + 10 + (pt.coords2d[0] - minX) / spanX * (pw - 20),
    pad.t + ph - 10 - (pt.coords2d[1] - minY) / spanY * (ph - 20)
  ];
  const idPts = points.filter((p) => p.domain === "id");
  const oodPts = points.filter((p) => p.domain === "ood");
  const pairCount = Math.min(idPts.length, oodPts.length, 48);
  ctx.save();
  ctx.strokeStyle = "rgba(192, 164, 255, 0.24)";
  ctx.setLineDash([2, 3]);
  ctx.lineWidth = 1;
  for (let i = 0; i < pairCount; i++) {
    const [x1, y1] = toCanvas(idPts[i]);
    const [x2, y2] = toCanvas(oodPts[i]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
  for (const p of points) {
    const [cx, cy] = toCanvas(p);
    if (p.domain === "id") {
      ctx.fillStyle = p.label >= 0.5 ? "#7be0ff" : "#4a90d9";
    } else if (p.domain === "ood") {
      ctx.fillStyle = p.correct ? "#f3c178" : "#fb7185";
    } else {
      ctx.fillStyle = "#c0a4ff";
    }
    ctx.beginPath();
    ctx.arc(cx, cy, p.domain === "counterfactual" ? 3.2 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = '400 9.5px "IBM Plex Mono", monospace';
  ctx.textAlign = "left";
  ctx.fillStyle = "#7be0ff";
  ctx.fillText("\u25CF ID", pad.l + pw - 210, pad.t + 14);
  ctx.fillStyle = "#f3c178";
  ctx.fillText("\u25CF OOD (OK)", pad.l + pw - 165, pad.t + 14);
  ctx.fillStyle = "#fb7185";
  ctx.fillText("\u25CF OOD (Err)", pad.l + pw - 95, pad.t + 14);
  ctx.fillStyle = "#c0a4ff";
  ctx.fillText("\u25CF CF", pad.l + pw - 26, pad.t + 14);
}
function drawCalibrationCurveChart(canvas, idBins, oodBins, meta) {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, w, h } = setup;
  const pad = { l: 54, r: 22, t: 38, b: 36 };
  const { pw, ph } = drawAxesAndMeta(ctx, w, h, pad, meta);
  ctx.save();
  ctx.strokeStyle = "rgba(210, 224, 248, 0.3)";
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  ctx.lineTo(pad.l + pw, pad.t);
  ctx.stroke();
  ctx.restore();
  const plotBins = (bins, color) => {
    const valid = bins.filter((b) => b.count > 0);
    if (valid.length === 0) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    valid.forEach((b, idx) => {
      const x = pad.l + b.meanConfidence * pw;
      const y = pad.t + ph - b.empiricalAccuracy * ph;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    for (const b of valid) {
      const x = pad.l + b.meanConfidence * pw;
      const y = pad.t + ph - b.empiricalAccuracy * ph;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  plotBins(idBins, "#7be0ff");
  plotBins(oodBins, "#fb7185");
  ctx.fillStyle = "#7e8da6";
  ctx.font = '400 9.5px "IBM Plex Mono", monospace';
  ctx.textAlign = "center";
  for (let i = 0; i <= 4; i++) {
    ctx.fillText((i * 0.25).toFixed(2), pad.l + pw * i / 4, pad.t + ph + 14);
  }
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    ctx.fillText((i * 0.25).toFixed(2), pad.l - 6, pad.t + ph - ph * i / 4 + 3);
  }
  ctx.textAlign = "left";
  ctx.fillStyle = "#7be0ff";
  ctx.fillText("\u25CF ID Reliability", pad.l + 10, pad.t + 16);
  ctx.fillStyle = "#fb7185";
  ctx.fillText("\u25CF OOD Reliability", pad.l + 115, pad.t + 16);
}
function drawRobustnessCurveChart(canvas, curve, meta) {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, w, h } = setup;
  const pad = { l: 54, r: 22, t: 38, b: 36 };
  const { pw, ph } = drawAxesAndMeta(ctx, w, h, pad, meta);
  if (curve.length === 0) return;
  ctx.fillStyle = "rgba(123, 224, 255, 0.14)";
  ctx.beginPath();
  curve.forEach((pt, idx) => {
    const x = pad.l + pt.severity * pw;
    const y = pad.t + ph - Math.max(0, Math.min(1, pt.ciHigh)) * ph;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  for (let i = curve.length - 1; i >= 0; i--) {
    const pt = curve[i];
    const x = pad.l + pt.severity * pw;
    const y = pad.t + ph - Math.max(0, Math.min(1, pt.ciLow)) * ph;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#7be0ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  curve.forEach((pt, idx) => {
    const x = pad.l + pt.severity * pw;
    const y = pad.t + ph - Math.max(0, Math.min(1, pt.accuracy)) * ph;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.save();
  ctx.strokeStyle = "#f3c178";
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  curve.forEach((pt, idx) => {
    const x = pad.l + pt.severity * pw;
    const y = pad.t + ph - Math.max(0, Math.min(1, pt.ece)) * ph;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
  for (const pt of curve) {
    const x = pad.l + pt.severity * pw;
    ctx.fillStyle = "#7be0ff";
    ctx.beginPath();
    ctx.arc(x, pad.t + ph - Math.max(0, Math.min(1, pt.accuracy)) * ph, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#7e8da6";
  ctx.font = '400 9.5px "IBM Plex Mono", monospace';
  ctx.textAlign = "center";
  for (let i = 0; i <= 5; i++) {
    ctx.fillText((i * 0.2).toFixed(1), pad.l + pw * i / 5, pad.t + ph + 14);
  }
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    ctx.fillText((i * 0.25).toFixed(2), pad.l - 6, pad.t + ph - ph * i / 4 + 3);
  }
  ctx.textAlign = "left";
  ctx.fillStyle = "#7be0ff";
  ctx.fillText("\u25CF Acc (95% CI)", pad.l + pw - 190, pad.t + 16);
  ctx.fillStyle = "#f3c178";
  ctx.fillText("--- ECE", pad.l + pw - 75, pad.t + 16);
}
function drawCounterfactualSweepChart(canvas, cf, meta) {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, w, h } = setup;
  const pad = { l: 54, r: 22, t: 38, b: 36 };
  const { pw, ph } = drawAxesAndMeta(ctx, w, h, pad, meta);
  const n = cf.sweepDeltas.length;
  if (n === 0) return;
  const minD = cf.sweepDeltas[0];
  const maxD = cf.sweepDeltas[n - 1];
  const span = maxD - minD || 1;
  const plotLine = (vals, color, dashed) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    if (dashed) ctx.setLineDash([4, 3]);
    ctx.beginPath();
    vals.forEach((v, idx) => {
      const x = pad.l + (cf.sweepDeltas[idx] - minD) / span * pw;
      const y = pad.t + ph - Math.max(0, Math.min(1, v)) * ph;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();
    vals.forEach((v, idx) => {
      const x = pad.l + (cf.sweepDeltas[idx] - minD) / span * pw;
      const y = pad.t + ph - Math.max(0, Math.min(1, v)) * ph;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    });
  };
  plotLine(cf.sweepMeanProb, "#c0a4ff", false);
  plotLine(cf.sweepFlipRate, "#6ee7b7", true);
  ctx.fillStyle = "#7e8da6";
  ctx.font = '400 9.5px "IBM Plex Mono", monospace';
  ctx.textAlign = "center";
  cf.sweepDeltas.forEach((d, idx) => {
    if (idx % 2 === 0) {
      ctx.fillText(d.toFixed(1), pad.l + (d - minD) / span * pw, pad.t + ph + 14);
    }
  });
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    ctx.fillText((i * 0.25).toFixed(2), pad.l - 6, pad.t + ph - ph * i / 4 + 3);
  }
  ctx.textAlign = "left";
  ctx.fillStyle = "#c0a4ff";
  ctx.fillText("\u25CF Mean P(y=1)", pad.l + 10, pad.t + 16);
  ctx.fillStyle = "#6ee7b7";
  ctx.fillText("--- Flip Rate", pad.l + 110, pad.t + 16);
}
function drawStatisticalUncertaintyChart(canvas, stats, idMetrics, oodMetrics, meta) {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, w, h } = setup;
  const pad = { l: 120, r: 24, t: 38, b: 36 };
  const { pw, ph } = drawAxesAndMeta(ctx, w, h, pad, meta);
  const rows = [
    {
      label: "ID Acc (95% CI)",
      est: idMetrics.accuracy,
      low: stats.idAccuracyCi95[0],
      high: stats.idAccuracyCi95[1],
      color: "#7be0ff"
    },
    {
      label: "OOD Acc (95% CI)",
      est: oodMetrics.accuracy,
      low: stats.oodAccuracyCi95[0],
      high: stats.oodAccuracyCi95[1],
      color: "#fb7185"
    },
    {
      label: "Gen Gap (95% CI)",
      est: idMetrics.accuracy - oodMetrics.accuracy,
      low: stats.gapCi95[0],
      high: stats.gapCi95[1],
      color: "#f3c178"
    }
  ];
  const minX = -0.2;
  const maxX = 1.05;
  const toX = (v) => pad.l + (Math.max(minX, Math.min(maxX, v)) - minX) / (maxX - minX) * pw;
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath();
  ctx.moveTo(toX(0), pad.t);
  ctx.lineTo(toX(0), pad.t + ph);
  ctx.stroke();
  rows.forEach((row, i) => {
    const y = pad.t + (i + 0.5) / rows.length * ph;
    ctx.fillStyle = "#98a6be";
    ctx.font = '400 10.5px "IBM Plex Mono", monospace';
    ctx.textAlign = "right";
    ctx.fillText(row.label, pad.l - 10, y + 4);
    ctx.strokeStyle = row.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toX(row.low), y);
    ctx.lineTo(toX(row.high), y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(toX(row.low), y - 5);
    ctx.lineTo(toX(row.low), y + 5);
    ctx.moveTo(toX(row.high), y - 5);
    ctx.lineTo(toX(row.high), y + 5);
    ctx.stroke();
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(toX(row.est), y, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = "#7e8da6";
  ctx.font = '400 9.5px "IBM Plex Mono", monospace';
  ctx.textAlign = "center";
  for (const v of [0, 0.25, 0.5, 0.75, 1]) {
    ctx.fillText(v.toFixed(2), toX(v), pad.t + ph + 14);
  }
}
function exportCanvasPng(canvas, filename) {
  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
export {
  drawCalibrationCurveChart,
  drawCounterfactualSweepChart,
  drawDistributionComparisonChart,
  drawRepresentationProjectionChart,
  drawRobustnessCurveChart,
  drawStatisticalUncertaintyChart,
  exportCanvasPng
};
