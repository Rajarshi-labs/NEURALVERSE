import { describe, expect, it } from 'vitest';
import { dampScalar } from './cameraSmoothing';

describe('camera smoothing', () => {
  it('moves toward the target without overshooting', () => {
    const next = dampScalar(0, 10, 1 / 60, 9);
    expect(next).toBeGreaterThan(0);
    expect(next).toBeLessThan(10);
  });

  it('is frame-rate independent over equal elapsed time', () => {
    let at30 = 0;
    let at60 = 0;
    for (let i = 0; i < 30; i += 1) at30 = dampScalar(at30, 1, 1 / 30, 8);
    for (let i = 0; i < 60; i += 1) at60 = dampScalar(at60, 1, 1 / 60, 8);
    expect(at30).toBeCloseTo(at60, 10);
  });

  it('does not jump for zero elapsed time', () => {
    expect(dampScalar(4, 9, 0)).toBe(4);
  });

  it('clamps unusually large frame gaps', () => {
    const next = dampScalar(0, 1, 5, 9);
    expect(next).toBeLessThan(1);
    expect(next).toBeGreaterThan(0);
  });

  it('returns the current value for invalid inputs', () => {
    expect(dampScalar(4, Number.NaN, 1 / 60)).toBe(4);
  });
});
