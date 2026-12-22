import { describe, expect, it } from 'vitest';
import { calculateRenderSize } from './renderResolution';

describe('render resolution limits', () => {
  it('renders a 16:9 viewport at the 4K cinematic target', () => {
    expect(calculateRenderSize(1920, 1080, 16384, 'cinematic')).toEqual({
      width: 3840,
      height: 2160,
      scale: 2,
    });
  });

  it('keeps balanced mode at the 1080p target', () => {
    expect(calculateRenderSize(1920, 1080, 16384, 'balanced')).toEqual({
      width: 1920,
      height: 1080,
      scale: 1,
    });
  });

  it('respects the 4K cinematic ceiling even on a larger GPU', () => {
    const result = calculateRenderSize(1920, 1080, 4096, 'cinematic');
    expect(result.width).toBe(3840);
    expect(result.height).toBe(2160);
    expect(result.width).toBeLessThanOrEqual(4096);
    expect(result.height).toBeLessThanOrEqual(4096);
  });

  it('preserves the viewport aspect ratio for ultrawide displays', () => {
    const result = calculateRenderSize(3440, 1440, 16384, 'cinematic');
    expect(result.width).toBe(3840);
    expect(result.height).toBe(1607);
    expect(result.width / result.height).toBeCloseTo(3440 / 1440, 2);
  });

  it('downscales safely when the viewport itself exceeds the 4K target', () => {
    const result = calculateRenderSize(9000, 5000, 16384, 'cinematic');
    expect(result.width).toBeLessThanOrEqual(3840);
    expect(result.height).toBeLessThanOrEqual(2160);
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
