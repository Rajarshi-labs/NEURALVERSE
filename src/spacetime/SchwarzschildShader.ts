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
  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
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
    p *= 2.03;
    amplitude *= 0.49;
  }
  return value;
}

float starLayer(vec3 direction, float frequency, float threshold, float size) {
  vec3 p = direction * frequency;
  vec3 cell = floor(p);
  vec3 local = fract(p) - 0.5;
  float seed = hash31(cell);
  float radius = length(local);
  float star = (1.0 - smoothstep(size * 0.22, size, radius)) * step(threshold, seed);
  float intensity = mix(0.55, 2.8, hash31(cell + 17.3));
  return star * intensity;
}

vec3 skyColor(vec3 direction) {
  direction = normalize(direction);
  float horizon = smoothstep(-0.55, 0.85, direction.y);
  vec3 sky = mix(vec3(0.004, 0.008, 0.016), vec3(0.008, 0.019, 0.035), horizon);
  float galacticBand = exp(-pow((direction.y + 0.16 * sin(direction.x * 5.0)) * 8.0, 2.0));
  float nebula = fbm(direction * 5.3 + vec3(0.0, 0.0, uTime * 0.006));
  sky += vec3(0.024, 0.034, 0.054) * galacticBand * smoothstep(0.28, 0.78, nebula);
  sky += vec3(0.012, 0.008, 0.023) * smoothstep(0.48, 0.83, fbm(direction * 9.0));
  float stars = starLayer(direction, 270.0, 0.9938, 0.052);
  stars += starLayer(direction, 640.0, 0.9975, 0.035) * 0.75;
  stars += starLayer(direction, 1120.0, 0.9990, 0.024) * 0.55;
  sky += vec3(0.72, 0.84, 1.0) * stars;
  float warmStars = starLayer(direction.yzx, 410.0, 0.9987, 0.03);
  sky += vec3(1.0, 0.58, 0.3) * warmStars * 0.55;
  return sky;
}

vec3 gravitationalAcceleration(vec3 position, vec3 direction) {
  float radiusSquared = max(dot(position, position), 1e-5);
  float radius = sqrt(radiusSquared);
  vec3 angularMomentum = cross(position, direction);
  float angularMomentumSquared = dot(angularMomentum, angularMomentum);
  vec3 acceleration = -3.0 * uMass * angularMomentumSquared * position /
    max(radiusSquared * radiusSquared * radius, 1e-5);
  float magnitude = length(acceleration);
  return magnitude > 1.2 ? acceleration * (1.2 / magnitude) : acceleration;
}

vec3 diskEmission(vec3 hit, vec3 rayDirection) {
  float radius = length(hit.xz);
  float angle = atan(hit.z, hit.x);
  float radialT = clamp((radius - 2.2) / (OUTER_DISK - 2.2), 0.0, 1.0);
  float localTime = uTime * (0.42 + (1.0 - radialT) * 1.15);
  float turbulence = fbm(vec3(hit.xz * 1.12, uTime * 0.035));
  float filaments = fbm(vec3(
    cos(angle * 3.0) * radius * 0.9,
    sin(angle * 3.0) * radius * 0.9,
    localTime
  ));
  float spiral = sin(angle * 13.0 - localTime * 2.1 + turbulence * 7.0 + filaments * 3.0);
  float density = smoothstep(-0.58, 0.88, spiral + (turbulence - 0.5) * 2.2);
  float innerHeat = pow(1.0 - radialT, 1.4);
  float edgeFade = smoothstep(2.15, 2.7, radius) * (1.0 - smoothstep(12.0, 13.6, radius));
  vec3 deepRed = vec3(0.19, 0.018, 0.006);
  vec3 orange = vec3(1.25, 0.24, 0.035);
  vec3 gold = vec3(2.1, 0.82, 0.28);
  vec3 hotWhite = vec3(2.5, 1.82, 1.08);
  vec3 temperature = mix(deepRed, orange, smoothstep(0.12, 0.9, innerHeat));
  temperature = mix(temperature, gold, smoothstep(0.42, 0.96, innerHeat));
  temperature = mix(temperature, hotWhite, smoothstep(0.78, 1.0, innerHeat) * 0.62);
  vec3 orbitalVelocity = normalize(vec3(-hit.z, 0.0, hit.x));
  float doppler = pow(max(0.18, 1.0 + 0.62 * dot(orbitalVelocity, -rayDirection)), 3.0);
  float turbulentBrightness = 0.42 + density * 0.82 + turbulence * 0.3;
  float modelStructure = 0.88 + uModelActivation * 0.3 + uModelGradient * uTraining * 0.16;
  float intensity = edgeFade * turbulentBrightness * doppler * modelStructure;
  float radialFalloff = mix(0.45, 1.2, innerHeat);
  return temperature * intensity * radialFalloff;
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
  return normalize(forward + right * ndc.x * aspect * 0.78 + up * ndc.y * 0.78);
}

vec3 traceSpacetime(vec3 rayOrigin, vec3 initialDirection) {
  // Rays with a large impact parameter barely bend and cannot reach the disk.
  // Keep their starfield direction and reserve numerical integration for the
  // strong-lensing region around the hole.
  float impactParameter = length(cross(rayOrigin, initialDirection));
  if (impactParameter > OUTER_DISK + 3.5) {
    return skyColor(initialDirection);
  }

  vec3 position = rayOrigin;
  vec3 direction = normalize(initialDirection);
  float closestApproach = 1e5;
  float diskHit = 0.0;
  vec3 emission = vec3(0.0);
  bool captured = false;
  const float stepLength = 0.31;

  for (int stepIndex = 0; stepIndex < RAY_STEPS; stepIndex++) {
    float radius = length(position);
    closestApproach = min(closestApproach, radius);
    if (radius <= EVENT_HORIZON * uMass * 1.015) {
      captured = true;
      break;
    }
    if (radius > 58.0 && stepIndex > 10) break;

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
      if (diskRadius > 2.2 && diskRadius < OUTER_DISK) {
        emission = diskEmission(crossing, direction);
        diskHit = 1.0;
        break;
      }
    }
    position = nextPosition;
    direction = nextDirection;
  }

  vec3 color;
  if (captured) color = vec3(0.0008, 0.0012, 0.0020);
  else if (diskHit > 0.5) color = emission;
  else color = skyColor(direction);

  float photonRing = exp(-pow((closestApproach - PHOTON_SPHERE * uMass) / 0.22, 2.0));
  color += vec3(0.92, 0.68, 0.36) * photonRing * 0.52;
  float outerGlow = exp(-pow((closestApproach - 4.5) / 1.2, 2.0)) * 0.035;
  color += vec3(0.16, 0.31, 0.48) * outerGlow;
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
  float vignette = 1.0 - smoothstep(0.18, 1.32, dot(ndc, ndc));
  color *= mix(0.66, 1.0, vignette);
  color *= 1.0 - uModelLoss * 0.035;
  color = mix(color, vec3(0.0), clamp(uFade, 0.0, 1.0));
  outColor = vec4(color, 1.0);
}
`;
