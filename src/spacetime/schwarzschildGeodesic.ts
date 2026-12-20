export interface SchwarzschildOrbitState {
  /** Dimensionless inverse radius U = M / r. */
  inverseRadius: number;
  /** dU / d(phi). Positive means the backward-traced ray is moving inward. */
  derivative: number;
}

export const SCHWARZSCHILD_EVENT_HORIZON_M = 2;
export const SCHWARZSCHILD_PHOTON_SPHERE_M = 3;
export const SCHWARZSCHILD_ISCO_M = 6;
export const SCHWARZSCHILD_CRITICAL_IMPACT_M = 3 * Math.sqrt(3);

/**
 * Schwarzschild null-geodesic orbit equation in units where the black-hole
 * mass M is one: d²U/d(phi)² + U = 3U², with U = M/r.
 */
export function schwarzschildOrbitAcceleration(inverseRadius: number): number {
  return 3 * inverseRadius * inverseRadius - inverseRadius;
}

/**
 * Initializes dU/d(phi) for an inward ray from a camera at U=M/r.
 * impactParameterM is the impact parameter measured in units of M.
 */
export function schwarzschildInitialInverseRadiusDerivative(
  impactParameterM: number,
  inverseRadius: number,
): number {
  if (!Number.isFinite(impactParameterM) || impactParameterM <= 0) {
    throw new RangeError('Impact parameter must be a positive finite number.');
  }
  if (!Number.isFinite(inverseRadius) || inverseRadius <= 0) {
    throw new RangeError('Inverse radius must be a positive finite number.');
  }
  const squared = 1 / (impactParameterM * impactParameterM)
    - inverseRadius * inverseRadius
    + 2 * inverseRadius * inverseRadius * inverseRadius;
  return Math.sqrt(Math.max(0, squared));
}

/** One fourth-order Runge-Kutta step in orbital angle phi. */
export function integrateSchwarzschildOrbit(
  state: SchwarzschildOrbitState,
  stepSize: number,
): SchwarzschildOrbitState {
  if (!Number.isFinite(stepSize) || stepSize <= 0) {
    throw new RangeError('The integration step must be a positive finite number.');
  }
  if (!Number.isFinite(state.inverseRadius) || !Number.isFinite(state.derivative)) {
    throw new RangeError('The orbit state must contain finite values.');
  }

  const acceleration = (u: number) => schwarzschildOrbitAcceleration(u);
  const k1u = state.derivative;
  const k1v = acceleration(state.inverseRadius);

  const k2u = state.derivative + 0.5 * stepSize * k1v;
  const k2v = acceleration(state.inverseRadius + 0.5 * stepSize * k1u);

  const k3u = state.derivative + 0.5 * stepSize * k2v;
  const k3v = acceleration(state.inverseRadius + 0.5 * stepSize * k2u);

  const k4u = state.derivative + stepSize * k3v;
  const k4v = acceleration(state.inverseRadius + stepSize * k3u);

  return {
    inverseRadius: state.inverseRadius + (stepSize / 6)
      * (k1u + 2 * k2u + 2 * k3u + k4u),
    derivative: state.derivative + (stepSize / 6)
      * (k1v + 2 * k2v + 2 * k3v + k4v),
  };
}
