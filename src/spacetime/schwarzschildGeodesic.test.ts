import { describe, expect, it } from 'vitest';
import {
  SCHWARZSCHILD_CRITICAL_IMPACT_M,
  SCHWARZSCHILD_EVENT_HORIZON_M,
  SCHWARZSCHILD_ISCO_M,
  SCHWARZSCHILD_PHOTON_SPHERE_M,
  integrateSchwarzschildOrbit,
  schwarzschildInitialInverseRadiusDerivative,
  schwarzschildLocalPhotonDirection,
  schwarzschildOrbitAcceleration,
} from './schwarzschildGeodesic';

describe('Schwarzschild geodesic reference math', () => {
  it('keeps the non-spinning Schwarzschild radii distinct', () => {
    expect(SCHWARZSCHILD_EVENT_HORIZON_M).toBe(2);
    expect(SCHWARZSCHILD_PHOTON_SPHERE_M).toBe(3);
    expect(SCHWARZSCHILD_ISCO_M).toBe(6);
    expect(SCHWARZSCHILD_CRITICAL_IMPACT_M).toBeCloseTo(3 * Math.sqrt(3), 12);
  });

  it('has the circular photon orbit as an equilibrium of the orbit equation', () => {
    expect(schwarzschildOrbitAcceleration(1 / 3)).toBeCloseTo(0, 12);
  });

  it('preserves the ideal circular photon-sphere orbit under RK4 integration', () => {
    let state = { inverseRadius: 1 / 3, derivative: 0 };
    for (let index = 0; index < 512; index += 1) {
      state = integrateSchwarzschildOrbit(state, 0.02);
    }
    expect(state.inverseRadius).toBeCloseTo(1 / 3, 11);
    expect(state.derivative).toBeCloseTo(0, 11);
  });

  it('initializes inward rays with a finite non-negative inverse-radius derivative', () => {
    const derivative = schwarzschildInitialInverseRadiusDerivative(6.5, 1 / 46);
    expect(Number.isFinite(derivative)).toBe(true);
    expect(derivative).toBeGreaterThan(0);
  });

  it('reconstructs a unit local photon direction from geodesic components', () => {
    const impact = 6.5;
    const inverseRadius = 1 / 8;
    const derivative = schwarzschildInitialInverseRadiusDerivative(impact, inverseRadius);
    const direction = schwarzschildLocalPhotonDirection(impact, inverseRadius, derivative);
    expect(Math.hypot(direction.radial, direction.tangential)).toBeCloseTo(1, 12);
    expect(direction.radial).toBeLessThan(0);
    expect(direction.tangential).toBeGreaterThan(0);
  });

  it('rejects invalid impact parameters and integration steps', () => {
    expect(() => schwarzschildInitialInverseRadiusDerivative(0, 1 / 46)).toThrow(RangeError);
    expect(() => integrateSchwarzschildOrbit({ inverseRadius: 0.1, derivative: 0.2 }, 0)).toThrow(RangeError);
  });
});
