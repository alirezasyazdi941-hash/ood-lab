import { SeededRandom } from "./prng.js";
function computeColumnStats(samples) {
  const n = samples.length;
  const d = samples[0]?.length ?? 0;
  const means = new Array(d).fill(0);
  const vars = new Array(d).fill(0);
  if (n === 0) return { means, vars };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) means[j] += samples[i][j];
  }
  for (let j = 0; j < d; j++) means[j] /= n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) {
      const diff = samples[i][j] - means[j];
      vars[j] += diff * diff;
    }
  }
  for (let j = 0; j < d; j++) vars[j] /= Math.max(1, n - 1);
  return { means, vars };
}
function applySingleShift(baseSamples, baseTargets, baseGroups, taskType, config, severityOverride, spuriousIdx) {
  const sev = Math.max(0, Math.min(1, severityOverride ?? config.severity));
  const rng = new SeededRandom(config.seed + Math.round(sev * 1e4));
  const d = baseSamples[0]?.length ?? 0;
  const outSamples = [];
  const outTargets = [];
  const outGroups = [];
  const angleRad = config.rotationAngleDeg * Math.PI / 180 * sev;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);
  const shiftType = config.shiftType === "multi_severity" ? "covariate" : config.shiftType;
  for (let i = 0; i < baseSamples.length; i++) {
    const x = [...baseSamples[i]];
    let y = baseTargets[i];
    let g = baseGroups[i];
    switch (shiftType) {
      case "covariate": {
        for (let j = 0; j < d; j++) {
          const factor = j === spuriousIdx ? -1.4 * sev : (j % 2 === 0 ? 1 : -0.8) * sev;
          x[j] = x[j] * (1 + 0.35 * sev) + 1.35 * factor;
        }
        break;
      }
      case "noise": {
        const sigma = config.noiseStd * (0.25 + 1.8 * sev);
        for (let j = 0; j < d; j++) {
          x[j] += rng.normal(0, sigma);
        }
        break;
      }
      case "corruption": {
        const pCorrupt = Math.min(0.95, config.corruptionRate * (0.2 + 1.2 * sev));
        for (let j = 0; j < d; j++) {
          if (rng.next() < pCorrupt) {
            x[j] = rng.next() < 0.65 ? 0 : rng.normal(0, 3.2 * sev);
          }
        }
        break;
      }
      case "domain": {
        if (d >= 2) {
          const x0 = x[0];
          const x1 = x[1];
          x[0] = cosA * x0 - sinA * x1 + 0.55 * sev;
          x[1] = sinA * x0 + cosA * x1 - 0.35 * sev;
        }
        if (spuriousIdx !== void 0 && spuriousIdx < d && rng.next() < 0.85 * sev) {
          x[spuriousIdx] = -x[spuriousIdx];
          g = 1;
        }
        break;
      }
      case "environment": {
        const envFactor = 1 + 0.8 * sev;
        for (let j = 0; j < d; j++) {
          if (j === spuriousIdx) {
            x[j] = -x[j] * (0.4 + 0.9 * sev) + rng.normal(0, 0.3 * sev);
          } else {
            x[j] = x[j] * envFactor + 0.45 * sev;
          }
        }
        g = 1;
        break;
      }
      case "perturbation": {
        const sign = y >= 0.5 ? -1 : 1;
        for (let j = 0; j < d; j++) {
          const delta = j < 2 ? sign * 0.9 * sev : rng.normal(0, 0.25 * sev);
          x[j] += delta;
        }
        break;
      }
      case "concept": {
        if (taskType === "classification") {
          const flipProb = 0.42 * sev;
          if (rng.next() < flipProb) {
            y = y === 1 ? 0 : 1;
          }
        } else {
          y = y * (1 - 0.5 * sev) + 0.8 * sev * Math.sin(x[0] ?? 0);
        }
        break;
      }
      case "label": {
        if (taskType === "classification") {
          const dropClass0Prob = 0.78 * sev;
          if (y === 0 && rng.next() < dropClass0Prob) {
            continue;
          }
        } else {
          if (y < 0 && rng.next() < 0.72 * sev) continue;
        }
        break;
      }
      case "imbalance": {
        if (taskType === "classification") {
          const keepMinority = Math.max(0.08, 1 - (1 - config.imbalanceRatio) * sev);
          if (y === 1 && rng.next() > keepMinority) {
            continue;
          }
        } else {
          if (g === 1 && rng.next() > Math.max(0.1, 1 - 0.8 * sev)) continue;
        }
        break;
      }
    }
    outSamples.push(x);
    outTargets.push(y);
    outGroups.push(g);
  }
  if (outSamples.length < 6 && baseSamples.length >= 6) {
    for (let k = 0; k < 6; k++) {
      outSamples.push([...baseSamples[k]]);
      outTargets.push(baseTargets[k]);
      outGroups.push(baseGroups[k]);
    }
  }
  return { samples: outSamples, targets: outTargets, groups: outGroups };
}
function generateDistributionShift(idSamples, idTargets, idGroups, taskType, config, spuriousIdx) {
  const primary = applySingleShift(
    idSamples,
    idTargets,
    idGroups,
    taskType,
    config,
    config.severity,
    spuriousIdx
  );
  const sweepLevels = config.multiSeverityLevels.length > 0 ? config.multiSeverityLevels : [0, 0.2, 0.4, 0.6, 0.8, 1];
  const sweepDatasets = sweepLevels.map((sev) => {
    const shifted = applySingleShift(
      idSamples,
      idTargets,
      idGroups,
      taskType,
      config,
      sev,
      spuriousIdx
    );
    return {
      severity: sev,
      samples: shifted.samples,
      targets: shifted.targets,
      groups: shifted.groups
    };
  });
  const idStats = computeColumnStats(idSamples);
  const oodStats = computeColumnStats(primary.samples);
  let meanDriftSq = 0;
  let idVarSum = 0;
  let oodVarSum = 0;
  for (let j = 0; j < idStats.means.length; j++) {
    const diff = oodStats.means[j] - idStats.means[j];
    meanDriftSq += diff * diff;
    idVarSum += idStats.vars[j];
    oodVarSum += oodStats.vars[j];
  }
  const idTargetMean = idTargets.reduce((a, b) => a + b, 0) / Math.max(1, idTargets.length);
  const oodTargetMean = primary.targets.reduce((a, b) => a + b, 0) / Math.max(1, primary.targets.length);
  return {
    config,
    idSamples,
    idTargets,
    idGroups,
    oodSamples: primary.samples,
    oodTargets: primary.targets,
    oodGroups: primary.groups,
    sweepDatasets,
    summary: {
      featureMeanDriftL2: Math.sqrt(meanDriftSq),
      featureVarianceRatio: oodVarSum / Math.max(1e-6, idVarSum),
      targetDistributionDrift: Math.abs(oodTargetMean - idTargetMean)
    }
  };
}
export {
  generateDistributionShift
};
