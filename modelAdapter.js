import { SeededRandom } from "./prng.js";
function sigmoid(z) {
  if (z >= 0) {
    const ez2 = Math.exp(-z);
    return 1 / (1 + ez2);
  }
  const ez = Math.exp(z);
  return ez / (1 + ez);
}
function tanh(z) {
  return Math.tanh(z);
}
function fitBrowserModel(trainSamples, trainTargets, taskType, config) {
  const n = trainSamples.length;
  const d = trainSamples[0]?.length ?? 1;
  const rng = new SeededRandom(config.seed);
  if (taskType === "regression" || config.kind === "ridge_regression") {
    const weights = Array.from({ length: d }, () => rng.normal(0, 0.05));
    let bias = 0;
    const lr2 = config.learningRate;
    const epochs2 = Math.max(20, config.epochs);
    for (let ep = 0; ep < epochs2; ep++) {
      const gradW = new Array(d).fill(0);
      let gradB = 0;
      for (let i = 0; i < n; i++) {
        let pred = bias;
        for (let j = 0; j < d; j++) pred += weights[j] * trainSamples[i][j];
        const err = pred - trainTargets[i];
        gradB += err;
        for (let j = 0; j < d; j++) gradW[j] += err * trainSamples[i][j];
      }
      bias -= lr2 * gradB / n;
      for (let j = 0; j < d; j++) {
        weights[j] -= lr2 * (gradW[j] / n + config.l2Penalty * weights[j]);
      }
    }
    const predictSingle2 = (x, yTrue = 0) => {
      let yPred = bias;
      for (let j = 0; j < d; j++) yPred += weights[j] * (x[j] ?? 0);
      const err = yPred - yTrue;
      const hidden1 = x.map((v, j) => tanh(weights[j] * v));
      const hidden2 = [yPred, ...hidden1.slice(0, 3)];
      return {
        yTrue,
        yPred,
        confidence: Math.exp(-Math.min(5, Math.abs(err))),
        hiddenLayer1: hidden1,
        hiddenLayer2: hidden2,
        correct: Math.abs(err) < 0.5,
        error: err
      };
    };
    return {
      config,
      taskType: "regression",
      inputDim: d,
      predictSingle: predictSingle2,
      predict: (samples, targets) => samples.map((x, i) => predictSingle2(x, targets[i] ?? 0))
    };
  }
  if (config.kind === "nearest_centroid") {
    const c0 = new Array(d).fill(0);
    const c1 = new Array(d).fill(0);
    let n0 = 0;
    let n1 = 0;
    for (let i = 0; i < n; i++) {
      if (trainTargets[i] === 1) {
        n1++;
        for (let j = 0; j < d; j++) c1[j] += trainSamples[i][j];
      } else {
        n0++;
        for (let j = 0; j < d; j++) c0[j] += trainSamples[i][j];
      }
    }
    for (let j = 0; j < d; j++) {
      c0[j] /= Math.max(1, n0);
      c1[j] /= Math.max(1, n1);
    }
    const predictSingle2 = (x, yTrue = 0) => {
      let d0 = 0;
      let d1 = 0;
      const hidden1 = new Array(d);
      for (let j = 0; j < d; j++) {
        const diff0 = x[j] - c0[j];
        const diff1 = x[j] - c1[j];
        d0 += diff0 * diff0;
        d1 += diff1 * diff1;
        hidden1[j] = diff0 - diff1;
      }
      const p1 = sigmoid((d0 - d1) * 0.65);
      const p0 = 1 - p1;
      const yPred = p1 >= 0.5 ? 1 : 0;
      return {
        yTrue,
        yPred,
        probabilities: [p0, p1],
        confidence: Math.max(p0, p1),
        hiddenLayer1: hidden1,
        hiddenLayer2: [-d0, -d1, p1 - p0, p1],
        correct: yPred === yTrue,
        error: Math.abs(yTrue - p1)
      };
    };
    return {
      config,
      taskType: "classification",
      inputDim: d,
      predictSingle: predictSingle2,
      predict: (samples, targets) => samples.map((x, i) => predictSingle2(x, targets[i] ?? 0))
    };
  }
  if (config.kind === "logistic_regression") {
    const weights = Array.from({ length: d }, () => rng.normal(0, 0.05));
    let bias = 0;
    const lr2 = config.learningRate;
    const epochs2 = Math.max(25, config.epochs);
    for (let ep = 0; ep < epochs2; ep++) {
      const gradW = new Array(d).fill(0);
      let gradB = 0;
      for (let i = 0; i < n; i++) {
        let z = bias;
        for (let j = 0; j < d; j++) z += weights[j] * trainSamples[i][j];
        const p = sigmoid(z);
        const diff = p - trainTargets[i];
        gradB += diff;
        for (let j = 0; j < d; j++) gradW[j] += diff * trainSamples[i][j];
      }
      bias -= lr2 * gradB / n;
      for (let j = 0; j < d; j++) {
        weights[j] -= lr2 * (gradW[j] / n + config.l2Penalty * weights[j]);
      }
    }
    const predictSingle2 = (x, yTrue = 0) => {
      let z = bias;
      const hidden1 = new Array(d);
      for (let j = 0; j < d; j++) {
        const contrib = weights[j] * (x[j] ?? 0);
        z += contrib;
        hidden1[j] = tanh(contrib);
      }
      const p1 = sigmoid(z);
      const p0 = 1 - p1;
      const yPred = p1 >= 0.5 ? 1 : 0;
      return {
        yTrue,
        yPred,
        probabilities: [p0, p1],
        confidence: Math.max(p0, p1),
        hiddenLayer1: hidden1,
        hiddenLayer2: [z, p1, p0, tanh(z)],
        correct: yPred === yTrue,
        error: Math.abs(yTrue - p1)
      };
    };
    return {
      config,
      taskType: "classification",
      inputDim: d,
      predictSingle: predictSingle2,
      predict: (samples, targets) => samples.map((x, i) => predictSingle2(x, targets[i] ?? 0))
    };
  }
  const h1Dim = Math.max(4, Math.min(16, config.hiddenDim));
  const h2Dim = Math.max(4, Math.floor(h1Dim / 2) + 2);
  const scale1 = Math.sqrt(1 / d);
  const scale2 = Math.sqrt(1 / h1Dim);
  const W1 = Array.from(
    { length: h1Dim },
    () => Array.from({ length: d }, () => rng.normal(0, scale1))
  );
  const b1 = new Array(h1Dim).fill(0);
  const W2 = Array.from(
    { length: h2Dim },
    () => Array.from({ length: h1Dim }, () => rng.normal(0, scale2))
  );
  const b2 = new Array(h2Dim).fill(0);
  const W3 = Array.from({ length: h2Dim }, () => rng.normal(0, Math.sqrt(1 / h2Dim)));
  let b3 = 0;
  const lr = config.learningRate;
  const epochs = Math.max(35, config.epochs);
  const l2 = config.l2Penalty;
  for (let ep = 0; ep < epochs; ep++) {
    const gW1 = Array.from({ length: h1Dim }, () => new Array(d).fill(0));
    const gb1 = new Array(h1Dim).fill(0);
    const gW2 = Array.from({ length: h2Dim }, () => new Array(h1Dim).fill(0));
    const gb2 = new Array(h2Dim).fill(0);
    const gW3 = new Array(h2Dim).fill(0);
    let gb3 = 0;
    for (let i = 0; i < n; i++) {
      const x = trainSamples[i];
      const h1 = new Array(h1Dim);
      for (let u = 0; u < h1Dim; u++) {
        let s = b1[u];
        for (let j = 0; j < d; j++) s += W1[u][j] * x[j];
        h1[u] = tanh(s);
      }
      const h2 = new Array(h2Dim);
      for (let v = 0; v < h2Dim; v++) {
        let s = b2[v];
        for (let u = 0; u < h1Dim; u++) s += W2[v][u] * h1[u];
        h2[v] = tanh(s);
      }
      let logit = b3;
      for (let v = 0; v < h2Dim; v++) logit += W3[v] * h2[v];
      const p = sigmoid(logit);
      const dLogit = p - trainTargets[i];
      gb3 += dLogit;
      const dh2 = new Array(h2Dim);
      for (let v = 0; v < h2Dim; v++) {
        gW3[v] += dLogit * h2[v];
        dh2[v] = dLogit * W3[v] * (1 - h2[v] * h2[v]);
      }
      const dh1 = new Array(h1Dim).fill(0);
      for (let v = 0; v < h2Dim; v++) {
        gb2[v] += dh2[v];
        for (let u = 0; u < h1Dim; u++) {
          gW2[v][u] += dh2[v] * h1[u];
          dh1[u] += dh2[v] * W2[v][u];
        }
      }
      for (let u = 0; u < h1Dim; u++) {
        const dz1 = dh1[u] * (1 - h1[u] * h1[u]);
        gb1[u] += dz1;
        for (let j = 0; j < d; j++) {
          gW1[u][j] += dz1 * x[j];
        }
      }
    }
    b3 -= lr * gb3 / n;
    for (let v = 0; v < h2Dim; v++) {
      W3[v] -= lr * (gW3[v] / n + l2 * W3[v]);
      b2[v] -= lr * gb2[v] / n;
      for (let u = 0; u < h1Dim; u++) {
        W2[v][u] -= lr * (gW2[v][u] / n + l2 * W2[v][u]);
      }
    }
    for (let u = 0; u < h1Dim; u++) {
      b1[u] -= lr * gb1[u] / n;
      for (let j = 0; j < d; j++) {
        W1[u][j] -= lr * (gW1[u][j] / n + l2 * W1[u][j]);
      }
    }
  }
  const predictSingle = (x, yTrue = 0) => {
    const h1 = new Array(h1Dim);
    for (let u = 0; u < h1Dim; u++) {
      let s = b1[u];
      for (let j = 0; j < d; j++) s += W1[u][j] * (x[j] ?? 0);
      h1[u] = tanh(s);
    }
    const h2 = new Array(h2Dim);
    for (let v = 0; v < h2Dim; v++) {
      let s = b2[v];
      for (let u = 0; u < h1Dim; u++) s += W2[v][u] * h1[u];
      h2[v] = tanh(s);
    }
    let logit = b3;
    for (let v = 0; v < h2Dim; v++) logit += W3[v] * h2[v];
    const p1 = sigmoid(logit);
    const p0 = 1 - p1;
    const yPred = p1 >= 0.5 ? 1 : 0;
    return {
      yTrue,
      yPred,
      probabilities: [p0, p1],
      confidence: Math.max(p0, p1),
      hiddenLayer1: h1,
      hiddenLayer2: h2,
      correct: yPred === yTrue,
      error: Math.abs(yTrue - p1)
    };
  };
  return {
    config,
    taskType: "classification",
    inputDim: d,
    predictSingle,
    predict: (samples, targets) => samples.map((x, i) => predictSingle(x, targets[i] ?? 0))
  };
}
const EXTERNAL_ADAPTER_CONTRACTS = [
  {
    framework: "scikit-learn",
    executionMode: "external_bridge_required",
    inputSchema: {
      samples: "number[][] (N x D float32/float64)",
      featureNames: "string[]"
    },
    outputSchema: {
      predictions: "number[]",
      probabilities: "number[][]",
      embeddings: "number[][] (optional N x H)"
    },
    limitations: "Requires an external Python HTTP/WebSocket bridge or precomputed JSON prediction export; cannot execute Python pickle objects directly in browser.",
    limitationsFa: "\u0646\u06CC\u0627\u0632\u0645\u0646\u062F \u067E\u0644 \u062E\u0627\u0631\u062C\u06CC Python \u06CC\u0627 \u062E\u0631\u0648\u062C\u06CC \u067E\u06CC\u0634\u200C\u0628\u06CC\u0646\u06CC JSON \u0627\u0633\u062A\u061B \u0627\u062C\u0631\u0627\u06CC \u0645\u0633\u062A\u0642\u06CC\u0645 \u0641\u0627\u06CC\u0644\u200C\u0647\u0627\u06CC pickle \u062F\u0631 \u0645\u0631\u0648\u0631\u06AF\u0631 \u0627\u0645\u06A9\u0627\u0646\u200C\u067E\u0630\u06CC\u0631 \u0646\u06CC\u0633\u062A."
  },
  {
    framework: "pytorch",
    executionMode: "external_bridge_required",
    inputSchema: {
      samples: "number[][] (N x D float32/float64)",
      featureNames: "string[]"
    },
    outputSchema: {
      predictions: "number[]",
      probabilities: "number[][]",
      embeddings: "number[][] (optional N x H)"
    },
    limitations: "Requires external TorchServe/FastAPI endpoint or ONNX/JSON precomputed logits & hidden activations.",
    limitationsFa: "\u0646\u06CC\u0627\u0632\u0645\u0646\u062F \u0633\u0631\u0648\u06CC\u0633 \u062E\u0627\u0631\u062C\u06CC TorchServe/FastAPI \u06CC\u0627 \u062E\u0631\u0648\u062C\u06CC \u0627\u0632 \u067E\u06CC\u0634 \u0645\u062D\u0627\u0633\u0628\u0647\u200C\u0634\u062F\u0647 \u0644\u0627\u062C\u06CC\u062A\u200C\u0647\u0627 \u0648 \u0646\u0647\u0641\u062A\u0647\u200C\u0647\u0627 \u0627\u0633\u062A."
  },
  {
    framework: "tensorflow",
    executionMode: "external_bridge_required",
    inputSchema: {
      samples: "number[][] (N x D float32/float64)",
      featureNames: "string[]"
    },
    outputSchema: {
      predictions: "number[]",
      probabilities: "number[][]",
      embeddings: "number[][] (optional N x H)"
    },
    limitations: "SavedModel/Keras models require external serving or conversion to precomputed JSON outputs.",
    limitationsFa: "\u0645\u062F\u0644\u200C\u0647\u0627\u06CC SavedModel/Keras \u0646\u06CC\u0627\u0632\u0645\u0646\u062F \u0633\u0631\u0648\u0631 \u062E\u0627\u0631\u062C\u06CC \u06CC\u0627 \u062A\u0628\u062F\u06CC\u0644 \u0628\u0647 \u062E\u0631\u0648\u062C\u06CC JSON \u0627\u0632 \u067E\u06CC\u0634 \u0645\u062D\u0627\u0633\u0628\u0647\u200C\u0634\u062F\u0647 \u0647\u0633\u062A\u0646\u062F."
  },
  {
    framework: "onnx",
    executionMode: "external_bridge_required",
    inputSchema: {
      samples: "number[][] (N x D float32/float64)",
      featureNames: "string[]"
    },
    outputSchema: {
      predictions: "number[]",
      probabilities: "number[][]",
      embeddings: "number[][] (optional N x H)"
    },
    limitations: "ONNX Runtime Web WASM/WebGPU adapter interface is specified; currently accepts precomputed outputs or external REST runner.",
    limitationsFa: "\u0631\u0627\u0628\u0637 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F ONNX \u062A\u0639\u0631\u06CC\u0641 \u0634\u062F\u0647 \u0627\u0633\u062A\u061B \u062F\u0631 \u062D\u0627\u0644 \u062D\u0627\u0636\u0631 \u0627\u0632 \u062E\u0631\u0648\u062C\u06CC\u200C\u0647\u0627\u06CC \u0627\u0632 \u067E\u06CC\u0634 \u0645\u062D\u0627\u0633\u0628\u0647\u200C\u0634\u062F\u0647 \u06CC\u0627 \u0627\u062C\u0631\u0627\u06AF\u0631 \u062E\u0627\u0631\u062C\u06CC \u067E\u0634\u062A\u06CC\u0628\u0627\u0646\u06CC \u0645\u06CC\u200C\u06A9\u0646\u062F."
  }
];
export {
  EXTERNAL_ADAPTER_CONTRACTS,
  fitBrowserModel
};
