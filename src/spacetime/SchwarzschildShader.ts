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

uniform vec2 uResolution;
uniform float uTime;
uniform float uYaw;
uniform float uPitch;
uniform float uDistance;
uniform float uMass;
uniform float uModelActivation;
uniform float uModelGradient;
uniform float uModelLoss;
uniform float uTraining;
uniform float uFade;

in vec2 vUv;
out vec4 outColor;

const float EVENT_HORIZON = 2.0;
const float PHOTON_SPHERE = 3.0;
const float INNER_DISK = 2.2;
const float OUTER_DISK = 13.5;
const int RAY_STEPS = 112;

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
  for (int octave = 0; octave < 3; octave++) {
    value += noise3(p) * amplitude;
    p *= 2.02;
    amplitude *= 0.48;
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
  float intensity = mix(0.42, 3.2, hash31(cell + 17.3));
  return star * intensity;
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

  float stars = starLayer(direction, 280.0, 0.9934, 0.052);
  stars += starLayer(direction, 650.0, 0.9973, 0.036) * 0.72;
  stars += starLayer(direction, 1160.0, 0.9990, 0.025) * 0.48;
  float warmStars = starLayer(direction.yzx, 430.0, 0.9984, 0.031);
  sky += vec3(0.70, 0.82, 1.0) * stars;
  sky += vec3(1.0, 0.57, 0.31) * warmStars * 0.46;

  float distantHaze = pow(max(0.0, 1.0 - abs(direction.y + 0.12)), 8.0);
  sky += vec3(0.010, 0.012, 0.022) * distantHaze;
  return sky;
}

vec3 gravitationalAcceleration(vec3 position, vec3 direction) {
  float radiusSquared = max(dot(position, position), 1e-5);
  vec3 angularMomentum = cross(position, direction);
  float angularMomentumSquared = dot(angularMomentum, angularMomentum);
  vec3 acceleration = -3.0 * uMass * angularMomentumSquared * position /
    max(radiusSquared * radiusSquared * sqrt(radiusSquared), 1e-5);
  float magnitude = length(acceleration);
  return magnitude > 1.25 ? acceleration * (1.25 / magnitude) : acceleration;
}

vec3 diskEmission(vec3 hit, vec3 rayDirection) {
  float radius = length(hit.xz);
  float angle = atan(hit.z, hit.x);
  float radialT = clamp((radius - INNER_DISK) / (OUTER_DISK - INNER_DISK), 0.0, 1.0);
  float orbitalRate = 1.9 / sqrt(max(radius, 2.2));
  float localTime = uTime * orbitalRate * 0.22;

  float turbulence = fbm(vec3(hit.xz * 1.05, uTime * 0.018));
  float filaments = fbm(vec3(
    cos(angle * 2.0) * radius,
    sin(angle * 2.0) * radius,
    localTime + radius * 0.17
  ));
  float spiralA = sin(angle * 12.0 - localTime * 8.0 + turbulence * 6.5 + filaments * 2.8);
  float spiralB = sin(angle * 23.0 - localTime * 11.0 + filaments * 4.0);
  float density = smoothstep(-0.72, 0.88, spiralA + (turbulence - 0.48) * 2.1);
  density = mix(density, density * (0.58 + 0.42 * smoothstep(-0.3, 0.8, spiralB)), 0.42);

  float innerHeat = pow(1.0 - radialT, 1.28);
  float innerRim = smoothstep(INNER_DISK, 2.9, radius);
  float outerFade = 1.0 - smoothstep(10.8, OUTER_DISK, radius);
  float radialProfile = innerRim * outerFade * (0.2 + innerHeat * 1.05);

  vec3 deepCrimson = vec3(0.19, 0.012, 0.006);
  vec3 ember = vec3(1.05, 0.105, 0.018);
  vec3 amber = vec3(2.0, 0.58, 0.13);
  vec3 incandescent = vec3(3.1, 2.0, 1.12);
  vec3 temperature = mix(deepCrimson, ember, smoothstep(0.03, 0.72, innerHeat));
  temperature = mix(temperature, amber, smoothstep(0.40, 0.92, innerHeat));
  temperature = mix(temperature, incandescent, smoothstep(0.82, 1.0, innerHeat) * 0.62);

  vec3 orbitalVelocity = normalize(vec3(-hit.z, 0.0, hit.x));
  float doppler = pow(clamp(1.0 + 0.55 * dot(orbitalVelocity, -rayDirection), 0.22, 1.75), 2.35);
  float hotSpot = 0.82 + 0.18 * sin(angle * 2.0 - localTime * 4.0 + turbulence * 5.0);
  float modelStructure = 0.94 + uModelActivation * 0.20 + uModelGradient * uTraining * 0.10;
  return temperature * radialProfile * (0.34 + density * 0.95) * doppler * hotSpot * modelStructure;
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
  return normalize(forward + right * ndc.x * aspect * 0.74 + up * ndc.y * 0.74);
}

vec3 traceSpacetime(vec3 rayOrigin, vec3 initialDirection) {
  float impactParameter = length(cross(rayOrigin, initialDirection));
  if (impactParameter > OUTER_DISK + 5.5) return skyColor(initialDirection);

  vec3 position = rayOrigin;
  vec3 direction = normalize(initialDirection);
  float closestApproach = 1e5;
  float photonGlow = 0.0;
  float coronaGlow = 0.0;
  vec3 diskLight = vec3(0.0);
  float diskHits = 0.0;
  bool captured = false;

  for (int stepIndex = 0; stepIndex < RAY_STEPS; stepIndex++) {
    float radius = length(position);
    closestApproach = min(closestApproach, radius);
    photonGlow = max(photonGlow, exp(-pow((radius - PHOTON_SPHERE * uMass) / 0.56, 2.0)));
    coronaGlow = max(coronaGlow, exp(-pow((radius - 4.5 * uMass) / 1.65, 2.0)));

    if (radius <= EVENT_HORIZON * uMass * 1.012) {
      captured = true;
      break;
    }
    if (radius > 64.0 && stepIndex > 12) break;

    float stepLength = mix(0.38, 0.17, smoothstep(12.0, 2.8, radius));
    vec3 k1p = direction;
    vec3 k1d = gravitationalAcceleration(position, direction);
    vec3 direction2 = normalize(direction + k1d * (stepLength * 0.5));
    vec3 position2 = position + k1p * (stepLength * 0.5);
    vec3 k2p = direction2;
    vec3 k2d = gravitationalAcceleration(position2, direction2);
    vec3 direction3 = normalize(direction + k2d * (stepLength * 0.5));
    vec3 position3 = position + k2p * (stepLength * 0.5);
    vec3 k3p = direction3;
    vec3 k3d = gravitationalAcceleration(position3, direction3);
    vec3 direction4 = normalize(direction + k3d * stepLength);
    vec3 position4 = position + k3p * stepLength;
    vec3 k4p = direction4;
    vec3 k4d = gravitationalAcceleration(position4, direction4);

    vec3 nextPosition = position + (stepLength / 6.0) * (k1p + 2.0 * k2p + 2.0 * k3p + k4p);
    vec3 nextDirection = normalize(direction + (stepLength / 6.0) * (k1d + 2.0 * k2d + 2.0 * k3d + k4d));

    if (position.y * nextPosition.y < 0.0) {
      float crossingT = position.y / (position.y - nextPosition.y);
      vec3 crossing = mix(position, nextPosition, crossingT);
      float diskRadius = length(crossing.xz);
      if (diskRadius > INNER_DISK && diskRadius < OUTER_DISK) {
        float layerWeight = diskHits < 0.5 ? 1.0 : 0.62;
        diskLight += diskEmission(crossing, direction) * layerWeight;
        diskHits += 1.0;
      }
    }

    position = nextPosition;
    direction = nextDirection;
  }

  vec3 background = skyColor(direction);
  vec3 color = captured ? background * 0.012 : background;
  color += diskLight * (captured ? 1.0 : 0.92);

  float photonShell = exp(-pow((closestApproach - PHOTON_SPHERE * uMass) / 0.23, 2.0));
  float innerLens = exp(-pow((closestApproach - 3.42 * uMass) / 0.78, 2.0));
  color += vec3(1.85, 1.18, 0.64) * max(photonShell, photonGlow * 0.22) * 0.92;
  color += vec3(0.12, 0.28, 0.48) * innerLens * 0.20;
  color += vec3(0.18, 0.30, 0.46) * coronaGlow * 0.035;

  float outerScattering = exp(-pow((closestApproach - 5.8 * uMass) / 2.4, 2.0));
  color += vec3(0.035, 0.075, 0.13) * outerScattering;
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
  vec3 color = traceSpacetime(rayOrigin, direction);

  float vignette = 1.0 - smoothstep(0.24, 1.46, dot(ndc, ndc));
  color *= mix(0.52, 1.0, vignette);
  float fineGrain = hash31(vec3(gl_FragCoord.xy, 7.31)) - 0.5;
  color += fineGrain * 0.006;
  color *= 1.0 - uModelLoss * 0.025;
  color = mix(color, vec3(0.0), clamp(uFade, 0.0, 1.0));
  outColor = vec4(color, 1.0);
}
`;
