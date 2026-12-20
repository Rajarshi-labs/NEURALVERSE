import { describe, expect, it } from 'vitest';
import { schwarzschildFragmentShader } from './SchwarzschildShader';

describe('Schwarzschild ray marcher', () => {
  it('keeps a fixed upper bound on ray integration iterations', () => {
    expect(schwarzschildFragmentShader).toMatch(/const int RAY_STEPS = 128;/);
    expect(schwarzschildFragmentShader).toMatch(/stepIndex < RAY_STEPS/);
  });

  it('computes the central-force angular-momentum invariant once per ray', () => {
    expect(schwarzschildFragmentShader).toContain(
      'vec3 angularMomentum = cross(rayOrigin, direction);',
    );
    expect(schwarzschildFragmentShader).toContain(
      'float gravityStrength = -3.0 * uMass * dot(angularMomentum, angularMomentum);',
    );
    expect(schwarzschildFragmentShader).not.toContain(
      'cross(position, direction)',
    );
  });

  it('uses a cheaper midpoint integration in the weak field', () => {
    expect(schwarzschildFragmentShader).toContain('if (radius > 8.0 * uMass)');
    expect(schwarzschildFragmentShader).toContain(
      'vec3 midpointAcceleration = gravitationalAcceleration(midpointPosition, gravityStrength);',
    );
  });

  it('retains the four-stage integration in the strong field', () => {
    expect(schwarzschildFragmentShader).toContain(
      'nextPosition = position + (stepLength / 6.0) * (k1p + 2.0 * k2p + 2.0 * k3p + k4p);',
    );
    expect(schwarzschildFragmentShader).toContain(
      'nextDirection = normalize(direction + (stepLength / 6.0) * (k1d + 2.0 * k2d + 2.0 * k3d + k4d));',
    );
  });

  it('does not calculate an unused photon glow inside the ray loop', () => {
    expect(schwarzschildFragmentShader).not.toContain('photonGlow');
    expect(schwarzschildFragmentShader).toContain(
      'float coronaGlow = exp(-pow(closestCoronaDistance / 1.65, 2.0));',
    );
  });
});
