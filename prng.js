class SeededRandom {
  constructor(seed) {
    const normalized = Math.floor(Number.isFinite(seed) ? seed : 42) >>> 0;
    this.initialSeed = normalized;
    this.state = normalized || 1;
  }
  /** Uniform float in [0, 1) */
  next() {
    let t = this.state += 1831565813;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  /** Uniform float in [min, max) */
  uniform(min = 0, max = 1) {
    return min + (max - min) * this.next();
  }
  /** Integer in [min, max] inclusive */
  int(min, max) {
    return Math.floor(this.uniform(min, max + 1));
  }
  /** Standard normal N(mean, std^2) via Box-Muller transform */
  normal(mean = 0, std = 1) {
    const u1 = Math.max(1e-12, this.next());
    const u2 = this.next();
    const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return mean + z0 * std;
  }
  /** Fisher-Yates shuffle returning a new array */
  shuffle(items) {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }
  /** Sample n indices with replacement */
  sampleIndicesWithReplacement(populationSize, sampleSize = populationSize) {
    const indices = new Array(sampleSize);
    for (let i = 0; i < sampleSize; i++) {
      indices[i] = Math.floor(this.next() * populationSize);
    }
    return indices;
  }
}
function hashConfig(payload) {
  const json = JSON.stringify(payload);
  let hash = 2166136261;
  for (let i = 0; i < json.length; i++) {
    hash ^= json.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return "cfg-" + (hash >>> 0).toString(16).padStart(8, "0");
}
export {
  SeededRandom,
  hashConfig
};
