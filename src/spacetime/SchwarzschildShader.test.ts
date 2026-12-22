import { describe, expect, it } from 'vitest';
import { schwarzschildFragmentShader } from './SchwarzschildShader';
import {
  SCHWARZSCHILD_CRITICAL_IMPACT_M,
  SCHWARZSCHILD_EVENT_HORIZON_M,
  SCHWARZSCHILD_ISCO_M,
  SCHWARZSCHILD_PHOTON_SPHERE_M,
  integrateSchwarzschildOrbit,
  schwarzschildInitialInverseRadiusDerivative,
  schwarzschildOrbitAcceleration,
} from './schwarzschildGeodesic';

describe('Schwarzschild ray marcher', () => {
  it('traces one backward ray per rendered fragment', () => {
    expect(schwarzschildFragmentShader).toContain(
      'One independently traced backward ray per output fragment / screen pixel.',
    );
    expect(schwarzschildFragmentShader).toContain(
      'float pixelFootprint = max(fwidth(impactParameter / uMass), 0.004);',
    );
  });

  it('uses the Schwarzschild horizon, photon sphere, ISCO, and critical shadow impact parameter', () => {
    expect(schwarzschildFragmentShader).toContain('const float EVENT_HORIZON = 2.0;');
    expect(schwarzschildFragmentShader).toContain('const float PHOTON_SPHERE = 3.0;');
    expect(schwarzschildFragmentShader).toContain('const float INNER_DISK = 6.0;');
    expect(schwarzschildFragmentShader).toContain('const float CRITICAL_IMPACT = 5.196152423;');
    expect(SCHWARZSCHILD_EVENT_HORIZON_M).toBe(2);
    expect(SCHWARZSCHILD_PHOTON_SPHERE_M).toBe(3);
    expect(SCHWARZSCHILD_ISCO_M).toBe(6);
    expect(SCHWARZSCHILD_CRITICAL_IMPACT_M).toBeCloseTo(3 * Math.sqrt(3), 12);
  });

  it('integrates the Schwarzschild null-geodesic orbit equation', () => {
    expect(schwarzschildFragmentShader).toContain(
      'return vec2(state.y, 3.0 * state.x * state.x - state.x);',
    );
    expect(schwarzschildOrbitAcceleration(1 / 3)).toBeCloseTo(0, 12);
  });

  it('preserves the circular photon-sphere solution under RK4 integration', () => {
    let state = { inverseRadius: 1 / 3, derivative: 0 };
    for (let index = 0; index < 512; index += 1) {
      state = integrateSchwarzschildOrbit(state, 0.02);
    }
    expect(state.inverseRadius).toBeCloseTo(1 / 3, 11);
    expect(state.derivative).toBeCloseTo(0, 11);
  });

  it('initializes inward null rays with a real, non-negative radial derivative', () => {
    const inverseRadius = 1 / 46;
    expect(schwarzschildInitialInverseRadiusDerivative(6.5, inverseRadius)).toBeGreaterThan(0);
    expect(schwarzschildInitialInverseRadiusDerivative(5.0, inverseRadius)).toBeGreaterThan(0);
  });

  it('has an adaptive 4,096-step cinematic ceiling and a balanced-mode uniform', () => {
    expect(schwarzschildFragmentShader).toContain('const int MAX_RAY_STEPS = 4096;');
    expect(schwarzschildFragmentShader).toContain('uniform int uRayStepLimit;');
    expect(schwarzschildFragmentShader).toContain('smoothstep(0.0, 0.12, photonOrbitDistance)');
    expect(schwarzschildFragmentShader).toContain('      0.004,');
    expect(schwarzschildFragmentShader).toContain('      0.024,');
  });

  it('applies disk temperature, Doppler beaming, and gravitational redshift', () => {
    expect(schwarzschildFragmentShader).toContain('float gravitationalFactor = sqrt');
    expect(schwarzschildFragmentShader).toContain('float dopplerFactor = 1.0 /');
    expect(schwarzschildFragmentShader).toContain('float relativisticBrightness = pow(energyShift, 4.0);');
    expect(schwarzschildFragmentShader).toContain('blackbodyDiskColor(localTemperature * energyShift * temperatureVariation)');
  });

  it('does not draw a synthetic circular glow over the photon ring', () => {
    expect(schwarzschildFragmentShader).not.toContain('criticalRing');
    expect(schwarzschildFragmentShader).not.toContain('photonShell');
    expect(schwarzschildFragmentShader).toContain('float photonOrbitDistance = abs(state.x - PHOTON_ORBIT_U);');
  });

  it('uses irregular multi-scale plasma rather than repeated sine-wave disk arms', () => {
    expect(schwarzschildFragmentShader).toContain('float plasmaFilaments =');
    expect(schwarzschildFragmentShader).toContain('float plasmaClumps =');
    expect(schwarzschildFragmentShader).not.toContain('angle * 13.0');
    expect(schwarzschildFragmentShader).not.toContain('angle * 27.0');
  });

  it('supersamples only the critical shadow boundary with four subpixel rays', () => {
    expect(schwarzschildFragmentShader).toContain('float criticalDistance = abs(impactParameter / uMass - CRITICAL_IMPACT);');
    expect(schwarzschildFragmentShader).toContain('vec2 sampleOffsets[4] = vec2[4](');
    expect(schwarzschildFragmentShader).toContain('refinedColor += traceSpacetime(');
  });

  it('does not add any emitted colour to a captured horizon ray', () => {
    expect(schwarzschildFragmentShader).toContain(
      'color = vec3(0.0);',
    );
    expect(schwarzschildFragmentShader).toContain(
      'color += fineGrain * 0.0012 * visiblePixelMask;',
    );
  });
});
