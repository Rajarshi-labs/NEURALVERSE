import { describe, expect, it } from 'vitest';
import {
  integrateKerrGeodesic,
  kerrOuterHorizonRadius,
  kerrPolarPotential,
  kerrProgradeIscoRadius,
  kerrPhotonConstantsFromZamo,
  kerrRadialPotential,
} from './kerrGeodesic';
import { kerrFragmentShader } from './KerrShader';

describe('Kerr spacetime geometry', () => {
  it('returns the Schwarzschild horizon and ISCO when spin is zero', () => {
    expect(kerrOuterHorizonRadius(0)).toBeCloseTo(2, 12);
    expect(kerrProgradeIscoRadius(0)).toBeCloseTo(6, 12);
  });

  it('moves the prograde ISCO inward for a rapidly spinning black hole', () => {
    expect(kerrOuterHorizonRadius(0.94)).toBeLessThan(2);
    expect(kerrProgradeIscoRadius(0.94)).toBeGreaterThan(kerrOuterHorizonRadius(0.94));
    expect(kerrProgradeIscoRadius(0.94)).toBeLessThan(2.5);
  });

  it('keeps the spin parameter inside the sub-extremal Kerr range', () => {
    expect(kerrOuterHorizonRadius(1)).toBeCloseTo(kerrOuterHorizonRadius(0.998), 12);
    expect(kerrOuterHorizonRadius(-1)).toBeCloseTo(2, 12);
  });

  it('normalizes a radial ZAMO photon to the Schwarzschild radial potential', () => {
    const radius = 46;
    const constants = kerrPhotonConstantsFromZamo(
      radius,
      Math.PI / 2,
      0,
      { radial: -1, polar: 0, azimuthal: 0 },
    );
    expect(constants.lambda).toBeCloseTo(0, 12);
    expect(constants.eta).toBeCloseTo(0, 12);
    expect(constants.radialVelocity).toBeCloseTo(-radius * radius, 8);
    expect(constants.radialVelocity ** 2).toBeCloseTo(
      kerrRadialPotential(radius, constants.lambda, constants.eta, 0),
      6,
    );
  });

  it('derives Carter constants consistent with both separated potentials', () => {
    const radius = 38;
    const theta = 1.12;
    const spin = 0.94;
    const norm = Math.hypot(-0.96, 0.18, 0.21);
    const constants = kerrPhotonConstantsFromZamo(
      radius,
      theta,
      spin,
      { radial: -0.96 / norm, polar: 0.18 / norm, azimuthal: 0.21 / norm },
    );

    expect(constants.energy).toBeGreaterThan(0);
    expect(constants.radialVelocity ** 2).toBeCloseTo(
      kerrRadialPotential(radius, constants.lambda, constants.eta, spin),
      5,
    );
    expect(constants.polarVelocity ** 2).toBeCloseTo(
      kerrPolarPotential(theta, constants.lambda, constants.eta, spin),
      7,
    );
  });

  it('rejects an observer placed at or inside the outer horizon', () => {
    expect(() => kerrPhotonConstantsFromZamo(
      2,
      Math.PI / 2,
      0,
      { radial: -1, polar: 0, azimuthal: 0 },
    )).toThrow(/outside the Kerr outer horizon/i);
  });

  it('advances a Kerr null geodesic with finite radial, polar and azimuthal state', () => {
    const state = {
      radius: 38,
      radialVelocity: -1200,
      theta: 1.12,
      polarVelocity: 1.6,
      azimuth: 0.2,
    };
    const next = integrateKerrGeodesic(
      state,
      { lambda: 2.5, eta: 3.2, spin: 0.94 },
      0.00001,
    );
    expect(Object.values(next).every(Number.isFinite)).toBe(true);
    expect(next.radius).toBeLessThan(state.radius);
    expect(next.azimuth).not.toBe(state.azimuth);
  });
});

describe('Kerr GPU ray tracer', () => {
  it('uses the Kerr spin and Carter radial/polar potentials', () => {
    expect(kerrFragmentShader).toContain('uniform float uSpin;');
    expect(kerrFragmentShader).toContain('float kerrRadialPotential(');
    expect(kerrFragmentShader).toContain('float kerrPolarPotential(');
    expect(kerrFragmentShader).toContain('float eta = covariantTheta');
    expect(kerrFragmentShader).toContain('float lambda = covariantPhi / photonEnergy;');
  });

  it('traces multiple equatorial crossings rather than stopping in the central hole', () => {
    expect(kerrFragmentShader).toContain('float diskCrossings = 0.0;');
    expect(kerrFragmentShader).toContain('if (previousThetaSide * nextThetaSide < 0.0)');
    expect(kerrFragmentShader).toContain('if (crossingRadius >= isco && crossingRadius <= OUTER_DISK)');
  });

  it('uses Kerr horizon and spin-dependent prograde ISCO values', () => {
    expect(kerrFragmentShader).toContain('float kerrHorizon(float spin)');
    expect(kerrFragmentShader).toContain('float kerrIsco(float spin)');
    expect(kerrFragmentShader).toContain('float isco = kerrIsco(a);');
  });

  it('samples the evolving MHD shearing-box state in the relativistic disk emission', () => {
    expect(kerrFragmentShader).toContain('uniform sampler2D uPlasmaTexture;');
    expect(kerrFragmentShader).toContain('vec4 mhdState = texture(uPlasmaTexture, plasmaUv);');
    expect(kerrFragmentShader).toContain('float density = radialDensity');
    expect(kerrFragmentShader).toContain('float electronTemperature =');
    expect(kerrFragmentShader).toContain('float magneticField =');
    expect(kerrFragmentShader).toContain('vec3 synchrotron = exp(');
    expect(kerrFragmentShader).toContain('float opticalDepth =');
  });

  it('does not paint a synthetic photon-ring circle', () => {
    expect(kerrFragmentShader).not.toContain('criticalRing');
    expect(kerrFragmentShader).not.toContain('photonShell');
    expect(kerrFragmentShader).toContain('return vec3(0.0);');
  });
});
