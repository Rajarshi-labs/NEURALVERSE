export const schwarzschildVertexShader = `
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const schwarzschildFragmentShader = `
precision highp float;
precision highp int;

uniform vec2 uResolution;
uniform float uTime;
uniform float uYaw;
uniform float uPitch;
uniform float uDistance;
uniform float uMass;
uniform float uFade;
uniform int uRayStepLimit;

in vec2 vUv;
out vec4 outColor;

// All radii below are expressed in units of the black-hole mass M.
const float EVENT_HORIZON = 2.0;
const float PHOTON_SPHERE = 3.0;
const float INNER_DISK = 6.0;   // Schwarzschild ISCO: r = 6M
const float OUTER_DISK = 24.0;
const float CRITICAL_IMPACT = 5.196152423; // 3 * sqrt(3) * M
const int MAX_RAY_STEPS = 4096;
const float PHOTON_ORBIT_U = 1.0 / 3.0;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  float x00 = mix(n000, n100, f.x);
  float x10 = mix(n010, n110, f.x);
  float x01 = mix(n001, n101, f.x);
  float x11 = mix(n011, n111, f.x);
  return mix(mix(x00, x10, f.y), mix(x01, x11, f.y), f.z);
}

float fbm(vec3 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int octave = 0; octave < 4; octave++) {
    value += noise3(p) * amplitude;
    p *= 2.02;
    amplitude *= 0.47;
  }
  return value;
}

float starLayer(vec3 direction, float frequency, float threshold, float size) {
  vec3 p = direction * frequency;
  vec3 cell = floor(p);
  vec3 local = fract(p) - 0.5;
  float seed = hash31(cell);
  float radius = length(local);
  float star = (1.0 - smoothstep(size * 0.18, size, radius)) * step(threshold, seed);
  float intensity = mix(0.28, 2.7, hash31(cell + 17.3));
  float phase = hash31(cell + 31.7) * 6.2831853;
  float twinkle = 0.88 + 0.12 * sin(uTime * (0.45 + seed * 1.2) + phase);
  return star * intensity * twinkle;
}

vec3 skyColor(vec3 direction) {
  direction = normalize(direction);
  float horizon = smoothstep(-0.62, 0.82, direction.y);
  vec3 sky = mix(vec3(0.0025, 0.0045, 0.010), vec3(0.009, 0.018, 0.034), horizon);

  float galacticCurve = direction.y + 0.16 * sin(direction.x * 4.6 + direction.z * 2.2);
  float galacticBand = exp(-pow(galacticCurve * 6.4, 2.0));
  float clouds = fbm(direction * 5.4 + vec3(0.0, uTime * 0.0018, 0.0));
  float dust = fbm(direction * 13.0 + vec3(2.7, 0.0, -uTime * 0.001));
  float cloudShape = smoothstep(0.28, 0.76, clouds + dust * 0.22);
  sky += vec3(0.020, 0.030, 0.052) * galacticBand * cloudShape;
  sky += vec3(0.018, 0.010, 0.027) * smoothstep(0.48, 0.82, fbm(direction * 8.7 + 4.0));
  sky += vec3(0.006, 0.014, 0.025) * smoothstep(0.45, 0.78, dust) * (1.0 - galacticBand * 0.55);

  float stars = starLayer(direction, 260.0, 0.9905, 0.050);
  stars += starLayer(direction, 610.0, 0.9964, 0.034) * 0.66;
  stars += starLayer(direction, 1120.0, 0.9987, 0.023) * 0.42;
  float warmStars = starLayer(direction.yzx, 390.0, 0.9978, 0.029);
  float blueStars = starLayer(direction.zxy, 820.0, 0.9991, 0.025);
  sky += vec3(0.69, 0.82, 1.0) * stars;
  sky += vec3(1.0, 0.60, 0.39) * warmStars * 0.42;
  sky += vec3(0.43, 0.67, 1.0) * blueStars * 0.38;

  float distantHaze = pow(max(0.0, 1.0 - abs(direction.y + 0.12)), 8.0);
  sky += vec3(0.010, 0.012, 0.022) * distantHaze;
  return sky;
}

// Planar null geodesics in Schwarzschild spacetime, using U = M/r:
// d²U/dφ² + U = 3U².
vec2 geodesicDerivative(vec2 state) {
  return vec2(state.y, 3.0 * state.x * state.x - state.x);
}

vec2 integrateGeodesicRK4(vec2 state, float stepSize) {
  vec2 k1 = geodesicDerivative(state);
  vec2 k2 = geodesicDerivative(state + 0.5 * stepSize * k1);
  vec2 k3 = geodesicDerivative(state + 0.5 * stepSize * k2);
  vec2 k4 = geodesicDerivative(state + stepSize * k3);
  return state + (stepSize / 6.0) * (k1 + 2.0 * k2 + 2.0 * k3 + k4);
}

vec3 positionOnOrbit(vec3 radialBasis, vec3 tangentBasis, float phi, float inverseRadius) {
  float radius = uMass / max(inverseRadius, 1e-6);
  return radius * (radialBasis * cos(phi) + tangentBasis * sin(phi));
}

vec3 blackbodyDiskColor(float normalizedTemperature) {
  float t = clamp(normalizedTemperature, 0.0, 1.5);
  vec3 deepRed = vec3(0.30, 0.006, 0.002);
  vec3 orange = vec3(1.05, 0.085, 0.008);
  vec3 gold = vec3(1.85, 0.53, 0.12);
  vec3 hotWhite = vec3(2.45, 1.92, 1.28);
  vec3 blueWhite = vec3(1.72, 2.08, 2.70);
  vec3 color = mix(deepRed, orange, smoothstep(0.04, 0.40, t));
  color = mix(color, gold, smoothstep(0.36, 0.74, t));
  color = mix(color, hotWhite, smoothstep(0.70, 1.00, t));
  color = mix(color, blueWhite, smoothstep(1.00, 1.38, t) * 0.70);
  return color;
}

vec3 diskEmission(vec3 hit, vec3 backTraceDirection, float pixelFootprint) {
  float radius = length(hit.xz) / uMass;
  float angle = atan(hit.z, hit.x);
  float innerRatio = INNER_DISK / max(radius, INNER_DISK);
  // Steady, optically-thick thin-disk temperature profile:
  // T⁴ ∝ r⁻³ [1 - sqrt(rISCO/r)].
  float rawFlux = pow(innerRatio, 3.0) * max(0.0, 1.0 - sqrt(innerRatio));
  const float PEAK_NOVIKOV_THORNE_SHAPE = 0.05665;
  float normalizedFlux = clamp(rawFlux / PEAK_NOVIKOV_THORNE_SHAPE, 0.0, 1.0);
  float localTemperature = pow(normalizedFlux, 0.25);

  // Advected, warped turbulence replaces repeated sine arms with irregular
  // clumps, narrow filaments, and broken plasma lanes.
  float orbitalRate = 1.0 / pow(max(radius, INNER_DISK), 1.5);
  float localTime = uTime * orbitalRate * 3.2;
  // Differential rotation shears the turbulence into broken, non-repeating
  // spiral lanes. Log-radius coordinates keep the structure legible across
  // the inner and outer disk instead of stretching one noise scale everywhere.
  float broadNoise = fbm(vec3(hit.xz * 0.24, uTime * 0.005));
  float warpX = noise3(vec3(hit.xz * 0.52 + 13.2, uTime * 0.011));
  float warpY = noise3(vec3(hit.zx * 0.52 - 7.4, -uTime * 0.009));
  vec2 warpedDisk = hit.xz * 1.42
    + (vec2(warpX, warpY) - 0.5) * (1.0 + 2.0 * orbitalRate);
  float fineStructure = fbm(vec3(warpedDisk * 2.0, uTime * 0.019));
  float microStructure = fbm(vec3(warpedDisk * 5.1 + 5.7, -uTime * 0.031));
  float highFrequency = noise3(vec3(warpedDisk * 11.5 - 2.4, uTime * 0.043));
  float logarithmicRadius = log(max(radius, INNER_DISK) / INNER_DISK);
  float spiralPhase = angle + 2.35 * logarithmicRadius - localTime;
  float spiralNoise = fbm(vec3(
    logarithmicRadius * 7.0,
    spiralPhase * 8.0,
    uTime * 0.017
  ));
  float turbulentFilaments = 1.0 - smoothstep(
    0.018,
    0.135,
    abs(spiralNoise - (0.20 + broadNoise * 0.56))
  );
  float turbulentClumps = smoothstep(
    0.25,
    0.72,
    broadNoise * 0.56 + fineStructure * 0.29
      + microStructure * 0.10 + highFrequency * 0.05
  );
  float plasmaFilaments = max(
    1.0 - smoothstep(
      0.025,
      0.16,
      abs(fineStructure - (0.16 + broadNoise * 0.58))
    ),
    turbulentFilaments * 0.86
  );
  float plasmaClumps = turbulentClumps;
  float diskTexture = 0.22 + 0.78 * plasmaClumps + 0.38 * plasmaFilaments;
  diskTexture *= 0.72 + 0.44 * microStructure;
  diskTexture *= 0.86 + 0.28 * highFrequency;
  diskTexture *= 0.90 + 0.10 * sin(spiralPhase * 1.7 + broadNoise * 3.0);

  // Circular-orbit speed measured by a local static observer in Schwarzschild:
  // beta = sqrt(M / (r - 2M)); M is one in these normalized coordinates.
  float beta = sqrt(1.0 / max(radius - 2.0, 1e-4));
  beta = clamp(beta, 0.0, 0.78);
  float gamma = inversesqrt(max(1.0 - beta * beta, 0.05));
  vec3 orbitalVelocity = normalize(vec3(-hit.z, 0.0, hit.x));
  // The shader traces camera-to-source; physical photon travel is the opposite direction.
  float cosTheta = clamp(dot(orbitalVelocity, -backTraceDirection), -1.0, 1.0);
  float dopplerFactor = 1.0 / max(gamma * (1.0 - beta * cosTheta), 0.08);
  float gravitationalFactor = sqrt(max(1e-4, 1.0 - 2.0 / max(radius, INNER_DISK)));
  float energyShift = clamp(gravitationalFactor * dopplerFactor, 0.05, 2.25);

  float innerEdge = smoothstep(INNER_DISK - pixelFootprint, INNER_DISK + pixelFootprint, radius);
  float outerEdge = 1.0 - smoothstep(OUTER_DISK - pixelFootprint, OUTER_DISK + pixelFootprint, radius);
  float relativisticBrightness = pow(energyShift, 4.0);
  float intensity = normalizedFlux * diskTexture * innerEdge * outerEdge * relativisticBrightness * 1.55;
  float temperatureVariation = 0.92 + 0.16 * plasmaClumps + 0.08 * plasmaFilaments;
  vec3 spectrum = blackbodyDiskColor(localTemperature * energyShift * temperatureVariation);
  float angularEmission = 0.78 + 0.22 * sqrt(max(abs(backTraceDirection.y), 0.04));
  return spectrum * intensity * angularEmission;
}

vec3 cameraRay(vec2 ndc, float aspect) {
  vec3 origin = vec3(
    sin(uYaw) * cos(uPitch) * uDistance,
    sin(uPitch) * uDistance,
    cos(uYaw) * cos(uPitch) * uDistance
  );
  vec3 forward = normalize(-origin);
  vec3 worldUp = vec3(0.0, 1.0, 0.0);
  vec3 right = normalize(cross(forward, worldUp));
  vec3 up = normalize(cross(right, forward));
  return normalize(forward + right * ndc.x * aspect * 0.60 + up * ndc.y * 0.60);
}

vec3 traceSpacetime(
  vec3 rayOrigin,
  vec3 initialDirection,
  float impactParameter,
  float pixelFootprint
) {
  vec3 radialBasis = normalize(rayOrigin);
  float radialComponent = dot(initialDirection, radialBasis);

  float inverseRadius = uMass / max(length(rayOrigin), 1e-5);
  // impactParameter was converted from the local camera ray to the
  // Schwarzschild impact parameter in main().
  float impactMass = impactParameter / uMass;
  if (impactMass < 1e-4) {
    return radialComponent < 0.0 ? vec3(0.0) : skyColor(initialDirection);
  }

  vec3 tangentialDirection = initialDirection - radialComponent * radialBasis;
  float tangentialLength = length(tangentialDirection);
  if (tangentialLength < 1e-6) return vec3(0.0);
  vec3 tangentBasis = tangentialDirection / tangentialLength;

  float inverseRadiusDerivative = sqrt(max(
    0.0,
    1.0 / (impactMass * impactMass)
      - inverseRadius * inverseRadius
      + 2.0 * inverseRadius * inverseRadius * inverseRadius
  ));
  // A camera ray already pointing outward must integrate with dU/d(phi) < 0.
  // This keeps even the background pixels on the per-pixel geodesic path.
  if (radialComponent > 0.0) inverseRadiusDerivative = -inverseRadiusDerivative;
  vec2 state = vec2(inverseRadius, inverseRadiusDerivative);
  vec3 position = rayOrigin;
  vec3 backgroundDirection = initialDirection;
  vec3 diskColor = vec3(0.0);
  float phi = 0.0;
  bool captured = false;
  bool hitDisk = false;
  bool escaped = false;

  for (int stepIndex = 0; stepIndex < MAX_RAY_STEPS; stepIndex++) {
    if (stepIndex >= uRayStepLimit) break;
    // Tighten angular integration around the unstable photon orbit. Rays
    // far from the critical orbit take larger steps and terminate earlier.
    float photonOrbitDistance = abs(state.x - PHOTON_ORBIT_U);
    float stepSize = mix(
      0.004,
      0.024,
      smoothstep(0.0, 0.12, photonOrbitDistance)
    );
    vec2 nextState = integrateGeodesicRK4(state, stepSize);
    float nextInverseRadius = nextState.x;
    float nextPhi = phi + stepSize;

    if (nextInverseRadius >= 1.0 / EVENT_HORIZON) {
      captured = true;
      break;
    }

    if (nextInverseRadius <= 0.0) {
      backgroundDirection = normalize(radialBasis * cos(nextPhi) + tangentBasis * sin(nextPhi));
      escaped = true;
      break;
    }

    vec3 nextPosition = positionOnOrbit(radialBasis, tangentBasis, nextPhi, nextInverseRadius);
    if (position.y * nextPosition.y < 0.0) {
      float crossingT = position.y / (position.y - nextPosition.y);
      vec3 crossing = mix(position, nextPosition, crossingT);
      float diskRadius = length(crossing.xz) / uMass;
      if (diskRadius >= INNER_DISK - pixelFootprint &&
          diskRadius <= OUTER_DISK + pixelFootprint) {
        float hitInverseRadius = mix(state.x, nextState.x, crossingT);
         float hitDerivative = mix(state.y, nextState.y, crossingT);
         float hitPhi = mix(phi, nextPhi, crossingT);
         float localMetric = sqrt(max(1.0 - 2.0 * hitInverseRadius, 1e-5));
         float localRadialComponent = -impactMass * hitDerivative;
         float localTangentComponent = impactMass * hitInverseRadius * localMetric;
         vec3 localRadialBasis = radialBasis * cos(hitPhi) + tangentBasis * sin(hitPhi);
         vec3 localTangentBasis = -radialBasis * sin(hitPhi) + tangentBasis * cos(hitPhi);
         vec3 crossingDirection = normalize(
           localRadialBasis * localRadialComponent
             + localTangentBasis * localTangentComponent
         );
        diskColor = diskEmission(crossing, crossingDirection, pixelFootprint);
        hitDisk = true;
        break;
      }
    }

    state = nextState;
    phi = nextPhi;
    position = nextPosition;
    backgroundDirection = normalize(radialBasis * cos(phi) + tangentBasis * sin(phi));

    if (state.x < 0.005 && state.y < 0.0) {
      escaped = true;
      break;
    }
  }

  vec3 color;
  if (captured) {
    // No emitted light is assigned to the event horizon / capture region.
    color = vec3(0.0);
  } else if (hitDisk) {
    color = diskColor;
  } else {
    color = skyColor(backgroundDirection);
  }

  // No circular halo is painted over the image. The narrow photon-ring
  // structure is produced by rays that spend a long time near r = 3M and
  // resolve higher-order, gravitationally lensed views of the emitting disk.
  return color;
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec3 rayOrigin = vec3(
    sin(uYaw) * cos(uPitch) * uDistance,
    sin(uPitch) * uDistance,
    cos(uYaw) * cos(uPitch) * uDistance
  );
  vec3 direction = cameraRay(ndc, aspect);

  // One independently traced backward ray per output fragment / screen pixel.
  float observerInverseRadius = uMass / max(length(rayOrigin), 1e-5);
  float observerMetricFactor = sqrt(max(1.0 - 2.0 * observerInverseRadius, 1e-5));
  float impactParameter = length(cross(rayOrigin, direction)) / observerMetricFactor;
  float pixelFootprint = max(fwidth(impactParameter / uMass), 0.004);
  vec3 color = traceSpacetime(rayOrigin, direction, impactParameter, pixelFootprint);

  // The shadow boundary is the most sensitive part of the image. Supersample
  // only pixels whose footprint overlaps the Schwarzschild critical impact
  // parameter, keeping the extra ray cost confined to the photon-ring edge.
  float criticalDistance = abs(impactParameter / uMass - CRITICAL_IMPACT);
  if (criticalDistance <= max(pixelFootprint * 1.2, 0.0025)) {
    vec2 sampleOffsets[4] = vec2[4](
      vec2(-1.0, -1.0),
      vec2(1.0, -1.0),
      vec2(-1.0, 1.0),
      vec2(1.0, 1.0)
    );
    vec2 subpixel = 1.0 / uResolution;
    vec3 refinedColor = vec3(0.0);
    for (int sampleIndex = 0; sampleIndex < 4; sampleIndex++) {
      vec2 sampleNdc = ndc + sampleOffsets[sampleIndex] * subpixel;
      vec3 sampleDirection = cameraRay(sampleNdc, aspect);
      float sampleImpactParameter = length(cross(rayOrigin, sampleDirection))
        / observerMetricFactor;
      refinedColor += traceSpacetime(
        rayOrigin,
        sampleDirection,
        sampleImpactParameter,
        pixelFootprint
      );
    }
    color = refinedColor * 0.25;
  }

  float vignette = 1.0 - smoothstep(0.24, 1.46, dot(ndc, ndc));
  color *= mix(0.52, 1.0, vignette);
  float fineGrain = hash31(vec3(gl_FragCoord.xy, 7.31)) - 0.5;
  float visiblePixelMask = step(1e-5, dot(color, vec3(1.0)));
  color += fineGrain * 0.0012 * visiblePixelMask;
  color = mix(color, vec3(0.0), clamp(uFade, 0.0, 1.0));
  outColor = vec4(max(color, vec3(0.0)), 1.0);
}
`;
