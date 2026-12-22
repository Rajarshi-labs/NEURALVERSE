import { describe, expect, it } from 'vitest';
import { ShearingBoxMHD } from './plasmaSimulation';

describe('reduced resistive-MHD shearing box', () => {
  it('creates a packed RGBA8 density, temperature, magnetic-field and current texture', () => {
    const simulation = new ShearingBoxMHD(64);
    const data = simulation.getTextureData();
    expect(data).toBeInstanceOf(Uint8Array);
    expect(data).toHaveLength(64 * 64 * 4);
    expect(data.some((value) => value > 0)).toBe(true);
    expect(data.some((value) => value < 255)).toBe(true);
  });

  it('evolves the magnetofluid state over time', () => {
    const simulation = new ShearingBoxMHD(64);
    const before = simulation.getTextureData().slice();
    const after = simulation.step(1 / 30);
    expect(after).toBe(simulation.getTextureData());
    expect(after.some((value, index) => value !== before[index])).toBe(true);
  });

  it('keeps encoded state bounded after repeated updates', () => {
    const simulation = new ShearingBoxMHD(64);
    for (let frame = 0; frame < 120; frame += 1) {
      simulation.step(1 / 60);
    }
    const data = simulation.getTextureData();
    expect(Array.from(data).every((value) => Number.isInteger(value) && value >= 0 && value <= 255)).toBe(true);
    expect(data.some((value) => value > 0)).toBe(true);
  });

  it('does not advance on zero, negative or invalid elapsed time', () => {
    const simulation = new ShearingBoxMHD(32);
    const before = simulation.getTextureData().slice();
    simulation.step(0);
    simulation.step(-1);
    simulation.step(Number.NaN);
    expect(simulation.getTextureData()).toEqual(before);
  });

  it('rejects grid sizes outside the supported range', () => {
    expect(() => new ShearingBoxMHD(8)).toThrow(/grid size/i);
    expect(() => new ShearingBoxMHD(512)).toThrow(/grid size/i);
  });
});
