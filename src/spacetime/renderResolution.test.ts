import { describe, expect, it } from 'vitest';
import { calculateRenderSize } from './renderResolution';

describe('render resolution limits', () => {
  it('renders a 16:9 viewport at the full 8K target in cinematic mode', () => {
    expect(calculateRenderSize(1920, 1080, 16384, 'cinematic')).toEqual({
      width: 7680,
      height: 4320,
      scale: 4,
    });
  });

  it('keeps balanced mode within its lower resolution ceiling', () => {
    expect(calculateRenderSize(1920, 1080, 16384, 'balanced')).toEqual({
      width: 2304,
      height: 1296,
      scale: 1.2,
    });
  });

  it('does not exceed a GPU-reported 4096-pixel dimension limit', () => {
    const result = calculateRenderSize(1920, 1080, 4096, 'cinematic');
    expect(result.width).toBe(4096);
    expect(result.height).toBe(2304);
    expect(result.width).toBeLessThanOrEqual(4096);
    expect(result.height).toBeLessThanOrEqual(4096);
  });

  it('preserves the viewport aspect ratio for ultrawide displays', () => {
    const result = calculateRenderSize(3440, 1440, 16384, 'cinematic');
    expect(result.width).toBe(7680);
    expect(result.height).toBe(3214);
    expect(result.width / result.height).toBeCloseTo(3440 / 1440, 3);
  });

  it('downscales safely when the viewport itself exceeds the 8K target', () => {
    const result = calculateRenderSize(9000, 5000, 16384, 'cinematic');
    expect(result.width).toBeLessThanOrEqual(7680);
    expect(result.height).toBeLessThanOrEqual(4320);
    expect(result.width / result.height).toBeCloseTo(9000 / 5000, 3);
  });

  it('returns safe positive dimensions for invalid viewport and GPU values', () => {
    expect(calculateRenderSize(Number.NaN, 0, Number.NaN, 'cinematic')).toEqual({
      width: 1,
      height: 1,
      scale: 1,
    });
  });

  it('never returns zero-sized drawing buffers', () => {
    const result = calculateRenderSize(0.25, 0.25, 0, 'balanced');
    expect(result.width).toBeGreaterThanOrEqual(1);
    expect(result.height).toBeGreaterThanOrEqual(1);
  });
});
