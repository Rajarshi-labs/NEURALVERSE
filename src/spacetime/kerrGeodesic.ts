export interface KerrObserverDirection {
  radial: number;
  polar: number;
  azimuthal: number;
}

export interface KerrPhotonConstants {
  energy: number;
  angularMomentum: number;
  carterConstant: number;
  lambda: number;
  eta: number;
  radialVelocity: number;
  polarVelocity: number;
}

export interface KerrGeodesicState {
  radius: number;
  radialVelocity: number;
  theta: number;
  polarVelocity: number;
  azimuth: number;
}

export interface KerrGeodesicConstants {
  lambda: number;
  eta: number;
  spin: number;
}

/** Boyer-Lindquist horizon radius in units of M. */
export function kerrOuterHorizonRadius(spin: number): number {
  const a = clampSpin(spin);
  return 1 + Math.sqrt(1 - a * a);
}

/** Prograde Kerr ISCO radius in units of M. */
export function kerrProgradeIscoRadius(spin: number): number {
  const a = clampSpin(spin);
  const z1 = 1 + Math.cbrt(1 - a * a)
    * (Math.cbrt(1 + a) + Math.cbrt(1 - a));
  const z2 = Math.sqrt(3 * a * a + z1 * z1);
  const radicand = Math.max(0, (3 - z1) * (3 + z1 + 2 * z2));
  return 3 + z2 - Math.sqrt(radicand);
}

/**
 * Convert a local photon direction measured by a zero-angular-momentum
 * observer (ZAMO) into the conserved Kerr quantities E, Lz and Q.
 *
 * The observer tetrad is orthonormal. All coordinates are in units M=1,
 * and the local photon energy is normalized to one.
 */
export function kerrPhotonConstantsFromZamo(
  radius: number,
  theta: number,
  spin: number,
  direction: KerrObserverDirection,
): KerrPhotonConstants {
  const a = clampSpin(spin);
  if (!(radius > kerrOuterHorizonRadius(a)) || !Number.isFinite(radius)) {
    throw new RangeError('The observer must be outside the Kerr outer horizon.');
  }
  if (!Number.isFinite(theta) || theta <= 0 || theta >= Math.PI) {
    throw new RangeError('The observer polar angle must lie strictly between zero and pi.');
  }
  const components = [direction.radial, direction.polar, direction.azimuthal];
  if (!components.every(Number.isFinite)) {
    throw new RangeError('The local photon direction must contain finite components.');
  }
  const norm = Math.hypot(...components);
  if (Math.abs(norm - 1) > 1e-5) {
    throw new RangeError('The local photon direction must be normalized.');
  }

  const sinTheta = Math.sin(theta);
  const cosTheta = Math.cos(theta);
  const sin2 = sinTheta * sinTheta;
  const sigma = radius * radius + a * a * cosTheta * cosTheta;
  const delta = radius * radius - 2 * radius + a * a;
  const aMetric = (radius * radius + a * a) ** 2 - a * a * delta * sin2;
  const lapse = Math.sqrt(sigma * delta / aMetric);
  const frameDragging = 2 * a * radius / aMetric;
  const gPhiPhi = aMetric * sin2 / sigma;
  const sqrtGPhiPhi = Math.sqrt(gPhiPhi);

  const pT = 1 / lapse;
  const pPhi = frameDragging / lapse + direction.azimuthal / sqrtGPhiPhi;
  const pR = direction.radial * Math.sqrt(delta / sigma);
  const pTheta = direction.polar / Math.sqrt(sigma);

  const gTT = -(1 - 2 * radius / sigma);
  const gTPhi = -2 * a * radius * sin2 / sigma;
  const covariantT = gTT * pT + gTPhi * pPhi;
  const covariantPhi = gTPhi * pT + gPhiPhi * pPhi;
  const energy = -covariantT;
  if (!(energy > 1e-8) || !Number.isFinite(energy)) {
    throw new RangeError('The selected local photon direction has non-positive energy at infinity.');
  }

  const lambda = covariantPhi / energy;
  const covariantTheta = sigma * pTheta;
  const eta = (covariantTheta / energy) ** 2
    + cosTheta * cosTheta * (lambda * lambda / sin2 - a * a);

  return {
    energy,
    angularMomentum: covariantPhi,
    carterConstant: eta * energy * energy,
    lambda,
    eta,
    radialVelocity: sigma * pR / energy,
    polarVelocity: covariantTheta / energy,
  };
}

/** Carter radial potential R(r), normalized to E=1. */
export function kerrRadialPotential(radius: number, lambda: number, eta: number, spin: number): number {
  const a = clampSpin(spin);
  const delta = radius * radius - 2 * radius + a * a;
  const p = radius * radius + a * a - a * lambda;
  return p * p - delta * ((lambda - a) ** 2 + eta);
}

/** Carter polar potential Theta(theta), normalized to E=1. */
export function kerrPolarPotential(theta: number, lambda: number, eta: number, spin: number): number {
  const a = clampSpin(spin);
  const sinTheta = Math.sin(theta);
  if (Math.abs(sinTheta) < 1e-8) return Number.NEGATIVE_INFINITY;
  const cosTheta = Math.cos(theta);
  return eta + a * a * cosTheta * cosTheta
    - lambda * lambda * cosTheta * cosTheta / (sinTheta * sinTheta);
}

/** One fourth-order Runge-Kutta step in the Kerr Mino parameter. */
export function integrateKerrGeodesic(
  state: KerrGeodesicState,
  constants: KerrGeodesicConstants,
  step: number,
): KerrGeodesicState {
  if (!(step > 0) || !Number.isFinite(step)) {
    throw new RangeError('The Mino integration step must be positive and finite.');
  }
  if (![state.radius, state.radialVelocity, state.theta, state.polarVelocity, state.azimuth,
    constants.lambda, constants.eta, constants.spin].every(Number.isFinite)) {
    throw new RangeError('The Kerr geodesic state and constants must be finite.');
  }

  const derivative = (s: KerrGeodesicState): KerrGeodesicState => {
    const r = Math.max(s.radius, kerrOuterHorizonRadius(constants.spin) + 1e-7);
    const a = clampSpin(constants.spin);
    const p = r * r + a * a - a * constants.lambda;
    const radialK = (constants.lambda - a) ** 2 + constants.eta;
    const deltaPrime = 2 * r - 2;
    const radialPrime = 4 * r * p - deltaPrime * radialK;

    const sinTheta = Math.max(Math.abs(Math.sin(s.theta)), 1e-7);
    const cosTheta = Math.cos(s.theta);
    const polarPrime = -2 * a * a * sinTheta * cosTheta
      + 2 * constants.lambda * constants.lambda * cosTheta / (sinTheta ** 3);

    const delta = r * r - 2 * r + a * a;
    const safeDelta = Math.max(delta, 1e-9);
    const phiPrime = constants.lambda / (sinTheta * sinTheta) - a
      + a * p / safeDelta;

    return {
      radius: s.radialVelocity,
      radialVelocity: 0.5 * radialPrime,
      theta: s.polarVelocity,
      polarVelocity: 0.5 * polarPrime,
      azimuth: phiPrime,
    };
  };

  const add = (s: KerrGeodesicState, d: KerrGeodesicState, scale: number): KerrGeodesicState => ({
    radius: s.radius + d.radius * scale,
    radialVelocity: s.radialVelocity + d.radialVelocity * scale,
    theta: s.theta + d.theta * scale,
    polarVelocity: s.polarVelocity + d.polarVelocity * scale,
    azimuth: s.azimuth + d.azimuth * scale,
  });

  const k1 = derivative(state);
  const k2 = derivative(add(state, k1, step * 0.5));
  const k3 = derivative(add(state, k2, step * 0.5));
  const k4 = derivative(add(state, k3, step));

  const result = {
    radius: state.radius + (step / 6) * (k1.radius + 2 * k2.radius + 2 * k3.radius + k4.radius),
    radialVelocity: state.radialVelocity + (step / 6) * (
      k1.radialVelocity + 2 * k2.radialVelocity + 2 * k3.radialVelocity + k4.radialVelocity
    ),
    theta: state.theta + (step / 6) * (k1.theta + 2 * k2.theta + 2 * k3.theta + k4.theta),
    polarVelocity: state.polarVelocity + (step / 6) * (
      k1.polarVelocity + 2 * k2.polarVelocity + 2 * k3.polarVelocity + k4.polarVelocity
    ),
    azimuth: state.azimuth + (step / 6) * (k1.azimuth + 2 * k2.azimuth + 2 * k3.azimuth + k4.azimuth),
  };

  return {
    ...result,
    theta: Math.max(1e-6, Math.min(Math.PI - 1e-6, result.theta)),
  };
}

function clampSpin(spin: number): number {
  if (!Number.isFinite(spin)) throw new RangeError('Kerr spin must be finite.');
  return Math.max(0, Math.min(0.998, spin));
}
