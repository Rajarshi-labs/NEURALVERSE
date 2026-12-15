export const NETWORK_SIZES = [2, 32, 32, 32, 1] as const;

export type Sample = { input: [number, number]; target: number; label: string };
export type NetworkSnapshot = {
  activations: number[][];
  preActivations: number[][];
  weights: number[][][];
  biases: number[][];
  weightGradients: number[][][];
  loss: number;
  accuracy: number;
  epoch: number;
};

export const XOR_SAMPLES: Sample[] = [
  { input: [0, 0], target: 0, label: '0, 0 → 0' },
  { input: [0, 1], target: 1, label: '0, 1 → 1' },
  { input: [1, 0], target: 1, label: '1, 0 → 1' },
  { input: [1, 1], target: 0, label: '1, 1 → 0' },
];

const sigmoid = (x: number) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, x))));

export class MLP {
  readonly sizes = [...NETWORK_SIZES];
  weights: number[][][] = [];
  biases: number[][] = [];
  weightGradients: number[][][] = [];
  epoch = 0;
  loss = 0.693;
  accuracy = 0;
  activations: number[][] = NETWORK_SIZES.map((size, index) =>
    index === 0 ? Array(size).fill(0) : index === NETWORK_SIZES.length - 1 ? [0.5] : Array(size).fill(0),
  );
  preActivations: number[][] = NETWORK_SIZES.map((size, index) =>
    index === 0 ? [] : index === NETWORK_SIZES.length - 1 ? [0] : Array(size).fill(0),
  );

  private random: () => number;
  private firstWeightMoment: number[][][] = [];
  private secondWeightMoment: number[][][] = [];
  private firstBiasMoment: number[][] = [];
  private secondBiasMoment: number[][] = [];
  private optimizerStep = 0;
  private readonly beta1 = 0.9;
  private readonly beta2 = 0.999;
  private readonly epsilon = 1e-8;

  constructor(seed?: number) {
    if (seed !== undefined) {
      let state = seed >>> 0;
      this.random = () => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 4294967296;
      };
    } else {
      this.random = Math.random;
    }
    this.initializeParameters();
    this.measureMetrics();
    this.evaluate(XOR_SAMPLES[1].input);
  }

  private initializeParameters() {
    // Xavier uniform is suitable for tanh hidden layers and keeps the initial
    // activations away from saturation.
    this.weights = this.sizes.slice(1).map((size, layer) => {
      const fanIn = this.sizes[layer];
      const limit = Math.sqrt(6 / (fanIn + size));
      return Array.from({ length: size }, () =>
        Array.from({ length: fanIn }, () => (this.random() * 2 - 1) * limit),
      );
    });
    this.biases = this.sizes.slice(1).map((size) => Array.from({ length: size }, () => 0));
    this.weightGradients = this.weights.map((layer) => layer.map((row) => row.map(() => 0)));
    this.resetOptimizer();
  }

  private resetOptimizer() {
    this.optimizerStep = 0;
    this.firstWeightMoment = this.weights.map((layer) => layer.map((row) => row.map(() => 0)));
    this.secondWeightMoment = this.weights.map((layer) => layer.map((row) => row.map(() => 0)));
    this.firstBiasMoment = this.biases.map((layer) => layer.map(() => 0));
    this.secondBiasMoment = this.biases.map((layer) => layer.map(() => 0));
  }

  snapshot(): NetworkSnapshot {
    return {
      activations: this.activations.map((layer) => [...layer]),
      preActivations: this.preActivations.map((layer) => [...layer]),
      weights: this.weights.map((layer) => layer.map((row) => [...row])),
      biases: this.biases.map((layer) => [...layer]),
      weightGradients: this.weightGradients.map((layer) => layer.map((row) => [...row])),
      loss: this.loss,
      accuracy: this.accuracy,
      epoch: this.epoch,
    };
  }

  private measureMetrics() {
    let totalLoss = 0;
    let correct = 0;
    for (const sample of XOR_SAMPLES) {
      const output = this.forward(sample.input).at(-1)![0];
      const bounded = Math.max(1e-8, Math.min(1 - 1e-8, output));
      totalLoss += -(sample.target * Math.log(bounded) + (1 - sample.target) * Math.log(1 - bounded));
      if ((output >= 0.5 ? 1 : 0) === sample.target) correct += 1;
    }
    this.loss = totalLoss / XOR_SAMPLES.length;
    this.accuracy = correct / XOR_SAMPLES.length;
  }

  private publish() {
    // Kept as an extension point for model observers. The worker owns the
    // actual UI publication cadence to avoid flooding the main thread.
  }

  forward(input: number[]): number[][] {
    const layers: number[][] = [[...input]];
    const preActivations: number[][] = [[]];
    for (let layer = 0; layer < this.weights.length; layer += 1) {
      const previous = layers[layer];
      const zValues = this.weights[layer].map((neuronWeights, neuron) =>
        neuronWeights.reduce((sum, weight, index) => sum + weight * previous[index], this.biases[layer][neuron]),
      );
      preActivations.push(zValues);
      const isOutputLayer = layer === this.weights.length - 1;
      layers.push(zValues.map((value) => isOutputLayer ? sigmoid(value) : Math.tanh(value)));
    }
    this.preActivations = preActivations;
    return layers;
  }

  evaluate(input: [number, number]) {
    this.activations = this.forward(input);
    return this.activations[this.activations.length - 1][0];
  }

  predict(input: [number, number]) {
    return this.forward(input).at(-1)![0];
  }

  trainEpoch(learningRate = 0.01): NetworkSnapshot {
    const gradientWeights = this.weights.map((layer) => layer.map((row) => row.map(() => 0)));
    const gradientBiases = this.biases.map((layer) => layer.map(() => 0));

    // Full-batch gradients: every epoch uses the same current parameter set
    // for all four XOR examples. This avoids order-dependent metric drift.
    for (const sample of XOR_SAMPLES) {
      const activations = this.forward(sample.input);
      const output = activations[activations.length - 1][0];
      const deltas: number[][] = this.weights.map((layer) => Array(layer.length).fill(0));
      const lastLayer = deltas.length - 1;

      // Binary cross-entropy with sigmoid output simplifies dL/dz to (a - y).
      deltas[lastLayer][0] = output - sample.target;

      for (let layer = lastLayer - 1; layer >= 0; layer -= 1) {
        for (let neuron = 0; neuron < deltas[layer].length; neuron += 1) {
          let propagated = 0;
          for (let nextNeuron = 0; nextNeuron < deltas[layer + 1].length; nextNeuron += 1) {
            propagated += this.weights[layer + 1][nextNeuron][neuron] * deltas[layer + 1][nextNeuron];
          }
          const activation = activations[layer + 1][neuron];
          deltas[layer][neuron] = propagated * (1 - activation * activation);
        }
      }

      for (let layer = 0; layer < this.weights.length; layer += 1) {
        for (let neuron = 0; neuron < this.weights[layer].length; neuron += 1) {
          gradientBiases[layer][neuron] += deltas[layer][neuron] / XOR_SAMPLES.length;
          for (let source = 0; source < this.weights[layer][neuron].length; source += 1) {
            gradientWeights[layer][neuron][source] +=
              (deltas[layer][neuron] * activations[layer][source]) / XOR_SAMPLES.length;
          }
        }
      }
    }

    // Adam optimizer with bias correction. Gradients remain in the snapshot
    // so the renderer can show where backpropagation is active.
    this.optimizerStep += 1;
    const rate = Math.max(0.0001, Math.min(0.1, learningRate));
    const correction1 = 1 - Math.pow(this.beta1, this.optimizerStep);
    const correction2 = 1 - Math.pow(this.beta2, this.optimizerStep);

    for (let layer = 0; layer < this.weights.length; layer += 1) {
      for (let neuron = 0; neuron < this.weights[layer].length; neuron += 1) {
        const biasGradient = gradientBiases[layer][neuron];
        this.firstBiasMoment[layer][neuron] =
          this.beta1 * this.firstBiasMoment[layer][neuron] + (1 - this.beta1) * biasGradient;
        this.secondBiasMoment[layer][neuron] =
          this.beta2 * this.secondBiasMoment[layer][neuron] + (1 - this.beta2) * biasGradient * biasGradient;
        const biasM = this.firstBiasMoment[layer][neuron] / correction1;
        const biasV = this.secondBiasMoment[layer][neuron] / correction2;
        this.biases[layer][neuron] -= rate * biasM / (Math.sqrt(biasV) + this.epsilon);

        for (let source = 0; source < this.weights[layer][neuron].length; source += 1) {
          const gradient = gradientWeights[layer][neuron][source];
          this.weightGradients[layer][neuron][source] = gradient;
          this.firstWeightMoment[layer][neuron][source] =
            this.beta1 * this.firstWeightMoment[layer][neuron][source] + (1 - this.beta1) * gradient;
          this.secondWeightMoment[layer][neuron][source] =
            this.beta2 * this.secondWeightMoment[layer][neuron][source] + (1 - this.beta2) * gradient * gradient;
          const m = this.firstWeightMoment[layer][neuron][source] / correction1;
          const v = this.secondWeightMoment[layer][neuron][source] / correction2;
          this.weights[layer][neuron][source] -= rate * m / (Math.sqrt(v) + this.epsilon);
        }
      }
    }

    this.epoch += 1;
    this.measureMetrics();
    this.activations = this.forward([0, 1]);
    this.publish();
    return this.snapshot();
  }

  reset() {
    this.epoch = 0;
    this.loss = 0.693;
    this.accuracy = 0;
    this.initializeParameters();
    this.measureMetrics();
    this.activations = this.forward([0, 1]);
    this.publish();
  }
}
