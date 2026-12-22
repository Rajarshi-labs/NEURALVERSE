import { describe, expect, it } from 'vitest';
import {
  makeCubeEdges,
  makeCubeVertices,
  DEFAULT_PLANE_ROTATION_OFFSETS,
  makeHypercubeCells,
  makeHypercubeEdges,
  makeHypercubeFaces,
  makeHypercubeVertices,
  hypersphereSliceRadius,
  project4D,
  rotate4D,
} from './TesseractWorld';

describe('four-dimensional spacetime geometry', () => {
  it('creates the 16 vertices and 32 edges of a tesseract', () => {
    const vertices = makeHypercubeVertices();
    const edges = makeHypercubeEdges();
    expect(vertices).toHaveLength(16);
    expect(edges).toHaveLength(32);
    expect(vertices.every((point) => point.length === 4 && point.every((v) => Math.abs(v) === 1))).toBe(true);
    expect(edges.every(([a, b]) => {
      const difference = a ^ b;
      return (difference & (difference - 1)) === 0;
    })).toBe(true);
  });

  it('creates twelve edges for a fixed-W three-dimensional cube', () => {
    expect(makeCubeEdges()).toHaveLength(12);
  });

  it('preserves four-dimensional length under rotations in all six coordinate planes', () => {
    const point = [0.25, -0.7, 0.8, -0.1];
    const rotated = rotate4D(point, 1.25, 0.3, 0.4, 0.5);
    const before = point.reduce((sum, value) => sum + value * value, 0);
    const after = rotated.reduce((sum, value) => sum + value * value, 0);
    expect(after).toBeCloseTo(before, 10);
  });

  it('mixes the four coordinates through the six independent rotation planes', () => {
    const rotated = rotate4D([1, 0, 0, 0], 1.25, 0.3, 0.4, 0.5);
    expect(rotated).toHaveLength(4);
    expect(rotated.every((coordinate) => Math.abs(coordinate) > 1e-5)).toBe(true);
  });

  it('creates a fixed-W cube with eight vertices at the requested coordinate', () => {
    const slice = makeCubeVertices(0.375);
    expect(slice).toHaveLength(8);
    expect(slice.every((vertex) => vertex[3] === 0.375)).toBe(true);
    expect(new Set(slice.map((vertex) => vertex.slice(0, 3).join(','))).size).toBe(8);
  });

  it('projects rotated 4D points into finite 3D coordinates', () => {
    const point = rotate4D([1, -1, 1, 1], 2.1, 0.8, 0.4, 0.2);
    const projected = project4D(point, 2.4);
    expect(Number.isFinite(projected.x)).toBe(true);
    expect(Number.isFinite(projected.y)).toBe(true);
    expect(Number.isFinite(projected.z)).toBe(true);
  });
  
  it('defines the eight cubic cells of a tesseract', () => {
    const cells = makeHypercubeCells();
    expect(cells).toHaveLength(8);
    expect(cells.every((cell) => cell.length === 8)).toBe(true);
    expect(cells.every((cell) => new Set(cell).size === 8)).toBe(true);
    expect(cells.flat().every((vertex) => vertex >= 0 && vertex < 16)).toBe(true);
  });

  it('constructs all 24 square faces of a tesseract with valid cyclic edges', () => {
    const faces = makeHypercubeFaces();
    expect(faces).toHaveLength(24);
    expect(faces.every((face) => face.length === 4 && new Set(face).size === 4)).toBe(true);
    expect(faces.flat().every((index) => index >= 0 && index < 16)).toBe(true);
    for (const face of faces) {
      for (let index = 0; index < 4; index += 1) {
        const difference = face[index] ^ face[(index + 1) % 4];
        expect((difference & (difference - 1)) === 0).toBe(true);
      }
    }
  });

  it('applies independent offsets to all six rotation planes without changing 4D length', () => {
    const point = [0.25, -0.7, 0.8, -0.1];
    const offsets = {
      ...DEFAULT_PLANE_ROTATION_OFFSETS,
      xy: 0.31,
      xz: -0.27,
      xw: 0.82,
      yz: 0.14,
      yw: -0.56,
      zw: 0.42,
    };
    const base = rotate4D(point, 0, 0, 0, 0);
    const rotated = rotate4D(point, 0, 0, 0, 0, offsets);
    const before = point.reduce((sum, value) => sum + value * value, 0);
    const after = rotated.reduce((sum, value) => sum + value * value, 0);
    expect(rotated).not.toEqual(base);
    expect(after).toBeCloseTo(before, 10);
  });

  it('uses the exact unit-hypersphere cross-section law r(w) = sqrt(1 - w^2)', () => {
    expect(hypersphereSliceRadius(0)).toBeCloseTo(1, 12);
    expect(hypersphereSliceRadius(0.6)).toBeCloseTo(0.8, 12);
    expect(hypersphereSliceRadius(-0.6)).toBeCloseTo(0.8, 12);
    expect(hypersphereSliceRadius(1)).toBeCloseTo(0, 12);
    expect(hypersphereSliceRadius(-1)).toBeCloseTo(0, 12);
    expect(hypersphereSliceRadius(2)).toBeCloseTo(0, 12);
  });

});