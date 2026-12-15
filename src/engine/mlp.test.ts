import { describe, expect, it } from 'vitest';
import { MLP, XOR_SAMPLES } from './mlp';

describe('MLP', () => {
  it('has the expected 2-32-32-32-1 topology', () => {
    const model = new MLP(42);
    expect(model.sizes).toEqual([2, 32, 32, 32, 1]);
    expect(model.forward([0, 1])).toHaveLength(5);
  });

  it('returns bounded probabilities for every XOR sample', () => {
    const model = new MLP(42);
    for (const sample of XOR_SAMPLES) {
      const prediction = model.predict(sample.input);
      expect(prediction).toBeGreaterThanOrEqual(0);
      expect(prediction).toBeLessThanOrEqual(1);
    }
  });

  it('updates weights, gradients and post-update loss during training', () => {
    const model = new MLP(42);
    const before = model.snapshot().weights[0][0][0];
    const result = model.trainEpoch(0.01);
    expect(result.epoch).toBe(1);
    expect(result.weights[0][0][0]).not.toBe(before);
    expect(result.weightGradients[0][0][0]).not.toBe(0);
    expect(Number.isFinite(result.loss)).toBe(true);
  });

  it('learns all four XOR cases with full-batch Adam', () => {
    const model = new MLP(2026);
    for (let i = 0; i < 1000; i += 1) model.trainEpoch(0.01);
    const predictions = XOR_SAMPLES.map((sample) => model.predict(sample.input));
    const correct = XOR_SAMPLES.filter((sample, index) =>
      (predictions[index] >= 0.5 ? 1 : 0) === sample.target,
    ).length;
    expect(correct).toBe(4);
    expect(model.loss).toBeLessThan(0.001);
  });
});
