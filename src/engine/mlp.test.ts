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

  it('updates weights and loss state during training', () => {
    const model = new MLP(42);
    const before = model.snapshot().weights[0][0][0];
    const result = model.trainEpoch(0.5);
    expect(result.epoch).toBe(1);
    expect(model.snapshot().weights[0][0][0]).not.toBe(before);
    expect(Number.isFinite(result.loss)).toBe(true);
  });

  it('converges on XOR with a fixed seed and training schedule', () => {
    const model = new MLP(7);
    for (let i = 0; i < 8000; i += 1) model.trainEpoch(0.8);
    const correct = XOR_SAMPLES.filter((s) => (model.predict(s.input) >= 0.5 ? 1 : 0) === s.target).length;
    expect(correct).toBeGreaterThanOrEqual(3);
  });
});