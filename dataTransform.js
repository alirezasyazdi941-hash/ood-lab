import { SeededRandom } from "./prng.js";
function transformAndSplitDataset(dataset, config) {
  const n = dataset.samples.length;
  const d = dataset.samples[0].length;
  const rng = new SeededRandom(config.seed);
  const indices = rng.shuffle(Array.from({ length: n }, (_, i) => i));
  const trainCount = Math.max(8, Math.min(n - 6, Math.floor(n * config.trainFraction)));
  const trainIdx = indices.slice(0, trainCount);
  const evalIdx = indices.slice(trainCount);
  const means = new Array(d).fill(0);
  const stds = new Array(d).fill(1);
  const mins = new Array(d).fill(Infinity);
  const maxs = new Array(d).fill(-Infinity);
  for (const idx of trainIdx) {
    const row = dataset.samples[idx];
    for (let j = 0; j < d; j++) {
      means[j] += row[j];
      if (row[j] < mins[j]) mins[j] = row[j];
      if (row[j] > maxs[j]) maxs[j] = row[j];
    }
  }
  for (let j = 0; j < d; j++) {
    means[j] /= trainCount;
  }
  const varAcc = new Array(d).fill(0);
  for (const idx of trainIdx) {
    const row = dataset.samples[idx];
    for (let j = 0; j < d; j++) {
      const diff = row[j] - means[j];
      varAcc[j] += diff * diff;
    }
  }
  for (let j = 0; j < d; j++) {
    const s = Math.sqrt(varAcc[j] / Math.max(1, trainCount - 1));
    stds[j] = s > 1e-8 ? s : 1;
  }
  const applyScale = (row) => {
    if (config.normalization === "none") return [...row];
    if (config.normalization === "minmax") {
      return row.map((v, j) => {
        const span = maxs[j] - mins[j];
        return span > 1e-8 ? (v - mins[j]) / span : 0;
      });
    }
    return row.map((v, j) => (v - means[j]) / stds[j]);
  };
  return {
    trainSamples: trainIdx.map((i) => applyScale(dataset.samples[i])),
    trainTargets: trainIdx.map((i) => dataset.targets[i]),
    trainGroups: trainIdx.map((i) => dataset.groups[i]),
    evalSamples: evalIdx.map((i) => applyScale(dataset.samples[i])),
    evalTargets: evalIdx.map((i) => dataset.targets[i]),
    evalGroups: evalIdx.map((i) => dataset.groups[i]),
    means,
    stds,
    mins,
    maxs
  };
}
export {
  transformAndSplitDataset
};
