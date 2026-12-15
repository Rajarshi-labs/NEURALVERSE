export const NETWORK_SIZES = [2, 32, 32, 32, 1] as const;

export type Sample = { input: [number, number]; target: number; label: string };
export type NetworkSnapshot = {
  activations: number[][];
  preActivations: number[][];
  weights: number[][][];
  biases: number[][];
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
  epoch = 0;
  loss = 0.693;
  accuracy = 0;
  activations: number[][] = NETWORK_SIZES.map((size, index) => index === 0 ? Array(size).fill(0) : index === NETWORK_SIZES.length - 1 ? [0.5] : Array(size).fill(0));
  preActivations: number[][] = NETWORK_SIZES.map((size, index) => index === 0 ? [] : index === NETWORK_SIZES.length - 1 ? [0] : Array(size).fill(0));
  private snapshotListeners = new Set<(snapshot: NetworkSnapshot) => void>();
  private random: () => number;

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
    // Xavier uniform keeps the wider, deeper network away from saturated hidden units.
    this.weights = this.sizes.slice(1).map((size, layer) => {
      const fanIn = this.sizes[layer];
      const limit = Math.sqrt(6 / (fanIn + size));
      return Array.from({ length: size }, () =>
        Array.from({ length: fanIn }, () => (this.random() * 2 - 1) * limit),
      );
    });
    this.biases = this.sizes.slice(1).map((size) => Array.from({ length: size }, () => 0));
  }

  subscribe(listener: (snapshot: NetworkSnapshot) => void) {
    this.snapshotListeners.add(listener);
    listener(this.snapshot());
    return () => this.snapshotListeners.delete(listener);
  }

  snapshot(): NetworkSnapshot {
    return {
      activations: this.activations.map((layer) => [...layer]),
      preActivations: this.preActivations.map((layer) => [...layer]),
      weights: this.weights.map((layer) => layer.map((row) => [...row])),
      biases: this.biases.map((layer) => [...layer]),
      loss: this.loss,
      accuracy: this.accuracy,
      epoch: this.epoch,
    };
  }

  private measureMetrics() {
    let totalLoss = 0;
    let correct = 0;
    for (const sample of XOR_SAMPLES) {
      const output = this.predict(sample.input);
      totalLoss += -(sample.target * Math.log(output + 1e-8) + (1 - sample.target) * Math.log(1 - output + 1e-8));
      if ((output >= 0.5 ? 1 : 0) === sample.target) correct += 1;
    }
    this.loss = totalLoss / XOR_SAMPLES.length;
    this.accuracy = correct / XOR_SAMPLES.length;
  }

  private publish() {
    const current = this.snapshot();
    this.snapshotListeners.forEach((listener) => listener(current));
  }

  forward(input: number[]): number[][] {
    const layers: number[][] = [[...input]];
    const preActivations: number[][] = [[]];
    for (let l = 0; l < this.weights.length; l += 1) {
      const previous = layers[l];
      const zValues = this.weights[l].map((neuronWeights, j) =>
        neuronWeights.reduce((sum, weight, i) => sum + weight * previous[i], this.biases[l][j]),
      );
      preActivations.push(zValues);
      const isOutputLayer = l === this.weights.length - 1;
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

  trainEpoch(learningRate = 0.8): NetworkSnapshot {
    let totalLoss = 0;
    let correct = 0;
    const samples = [...XOR_SAMPLES];
    for (let i = samples.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.random() * (i + 1));
      [samples[i], samples[j]] = [samples[j], samples[i]];
    }

    for (const sample of samples) {
      const activations = this.forward(sample.input);
      const output = activations.at(-1)![0];
      const error = output - sample.target;
      totalLoss += -(sample.target * Math.log(output + 1e-8) + (1 - sample.target) * Math.log(1 - output + 1e-8));
      if ((output >= 0.5 ? 1 : 0) === sample.target) correct += 1;

      const deltas: number[][] = this.weights.map((layer) => Array(layer.length).fill(0));
      const last = deltas.length - 1;
      deltas[last][0] = error;
      for (let l = last - 1; l >= 0; l -= 1) {
        for (let j = 0; j < deltas[l].length; j += 1) {
          let propagated = 0;
          for (let k = 0; k < deltas[l + 1].length; k += 1) propagated += this.weights[l + 1][k][j] * deltas[l + 1][k];
          const a = activations[l + 1][j];
          deltas[l][j] = propagated * (1 - a * a);
        }
      }

      for (let l = 0; l < this.weights.length; l += 1) {
        for (let j = 0; j < this.weights[l].length; j += 1) {
          this.biases[l][j] -= learningRate * deltas[l][j];
          for (let i = 0; i < this.weights[l][j].length; i += 1) {
            this.weights[l][j][i] -= learningRate * deltas[l][j] * activations[l][i];
          }
        }
      }
    }

    this.epoch += 1;
    this.loss = totalLoss / samples.length;
    this.accuracy = correct / samples.length;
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