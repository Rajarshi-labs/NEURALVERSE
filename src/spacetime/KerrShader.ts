export const kerrVertexShader = `
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const kerrFragmentShader = `
precision highp float;
precision highp int;

uniform vec2 uResolution;
uniform float uTime;
uniform float uYaw;
uniform float uPitch;
uniform float uDistance;
uniform float uSpin;
uniform float uDiskExposure;
uniform float uHighOrderGain;
uniform sampler2D uPlasmaTexture;
uniform float uFade;
uniform int uRayStepLimit;

in vec2 vUv;
out vec4 outColor;

const float PI = 3.141592653589793;
const float OUTER_DISK = 40.0;
const int MAX_RAY_STEPS = 8192;
const int MAX_DISK_CROSSINGS = 24;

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
  float sum = 0.0;
  float amplitude = 0.5;
  for (int octave = 0; octave < 4; octave++) {
    sum += noise3(p) * amplitude;
    p *= 2.03;
    amplitude *= 0.47;
  }
  return sum;
}

float starLayer(vec3 direction, float frequency, float threshold, float size) {
  vec3 p = direction * frequency;
  vec3 cell = floor(p);
  vec3 local = fract(p) - 0.5;
  float seed = hash31(cell);
  float radius = length(local);
  float star = (1.0 - smoothstep(size * 0.16, size, radius)) * step(threshold, seed);
  float intensity = mix(0.24, 2.6, hash31(cell + 17.3));
  float phase = hash31(cell + 31.7) * 6.2831853;
  return star * intensity * (0.92 + 0.08 * sin(uTime * 0.6 + phase));
}

vec3 skyColor(vec3 direction) {
  direction = normalize(direction);
  float horizon = smoothstep(-0.65, 0.78, direction.y);
  vec3 sky = mix(vec3(0.0016, 0.0032, 0.007), vec3(0.008, 0.017, 0.032), horizon);
  float galacticCurve = direction.y + 0.14 * sin(direction.x * 4.1 + direction.z * 2.6);
  float galacticBand = exp(-pow(galacticCurve * 6.8, 2.0));
  float broadCloud = fbm(direction * 5.0 + vec3(0.0, uTime * 0.001, 0.0));
  float dust = fbm(direction * 14.0 + vec3(2.4, 0.0, -uTime * 0.0013));
  float cloudShape = smoothstep(0.30, 0.78, broadCloud + dust * 0.24);
  sky += vec3(0.032, 0.048, 0.078) * galacticBand * cloudShape;
  sky += vec3(0.018, 0.009, 0.022) * smoothstep(0.5, 0.82, fbm(direction * 8.4 + 3.7));
  float stars = starLayer(direction, 250.0, 0.9902, 0.050);
  stars += starLayer(direction, 590.0, 0.9965, 0.033) * 0.68;
  stars += starLayer(direction, 1080.0, 0.9988, 0.023) * 0.40;
  sky += vec3(1.05, 1.16, 1.34) * stars;
  sky += vec3(1.0, 0.62, 0.40) * starLayer(direction.yzx, 390.0, 0.9978, 0.028) * 0.38;
  sky += vec3(0.42, 0.65, 1.0) * starLayer(direction.zxy, 810.0, 0.9990, 0.025) * 0.34;
  return sky;
}

float kerrIsco(float spin) {
  float a = clamp(spin, 0.0, 0.998);
  float a2 = a * a;
  float z1 = 1.0 + pow(1.0 - a2, 1.0 / 3.0)
    * (pow(1.0 + a, 1.0 / 3.0) + pow(1.0 - a, 1.0 / 3.0));
  float z2 = sqrt(3.0 * a2 + z1 * z1);
  return 3.0 + z2 - sqrt(max(0.0, (3.0 - z1) * (3.0 + z1 + 2.0 * z2)));
}

float kerrHorizon(float spin) {
  float a = clamp(spin, 0.0, 0.998);
  return 1.0 + sqrt(max(0.0, 1.0 - a * a));
}

float kerrRadialPotential(float r, float lambda, float eta, float spin) {
  float a = clamp(spin, 0.0, 0.998);
  float delta = r * r - 2.0 * r + a * a;
  float p = r * r + a * a - a * lambda;
  return p * p - delta * ((lambda - a) * (lambda - a) + eta);
}

float kerrPolarPotential(float theta, float lambda, float eta, float spin) {
  float a = clamp(spin, 0.0, 0.998);
  float s = max(abs(sin(theta)), 1e-5);
  float c = cos(theta);
  return eta + a * a * c * c - lambda * lambda * c * c / (s * s);
}

vec4 kerrStateDerivative(vec4 state, float lambda, float eta, float spin) {
  float r = max(state.x, kerrHorizon(spin) + 1e-5);
  float a = clamp(spin, 0.0, 0.998);
  float p = r * r + a * a - a * lambda;
  float k = (lambda - a) * (lambda - a) + eta;
  float radialPrime = 4.0 * r * p - (2.0 * r - 2.0) * k;
  float s = max(abs(sin(state.z)), 1e-5);
  float c = cos(state.z);
  float polarPrime = -2.0 * a * a * s * c
    + 2.0 * lambda * lambda * c / (s * s * s);
  return vec4(state.y, 0.5 * radialPrime, state.w, 0.5 * polarPrime);
}

float kerrAzimuthDerivative(vec4 state, float lambda, float spin) {
  float r = max(state.x, kerrHorizon(spin) + 1e-5);
  float a = clamp(spin, 0.0, 0.998);
  float s2 = max(sin(state.z) * sin(state.z), 1e-8);
  float delta = max(r * r - 2.0 * r + a * a, 1e-8);
  float p = r * r + a * a - a * lambda;
  return lambda / s2 - a + a * p / delta;
}

vec4 integrateKerrStep(
  vec4 state,
  float phi,
  float h,
  float lambda,
  float eta,
  float spin,
  out float nextPhi
) {
  vec4 k1 = kerrStateDerivative(state, lambda, eta, spin);
  float p1 = kerrAzimuthDerivative(state, lambda, spin);

  vec4 s2 = state + 0.5 * h * k1;
  vec4 k2 = kerrStateDerivative(s2, lambda, eta, spin);
  float p2 = kerrAzimuthDerivative(s2, lambda, spin);

  vec4 s3 = state + 0.5 * h * k2;
  vec4 k3 = kerrStateDerivative(s3, lambda, eta, spin);
  float p3 = kerrAzimuthDerivative(s3, lambda, spin);

  vec4 s4 = state + h * k3;
  vec4 k4 = kerrStateDerivative(s4, lambda, eta, spin);
  float p4 = kerrAzimuthDerivative(s4, lambda, spin);

  nextPhi = phi + (h / 6.0) * (p1 + 2.0 * p2 + 2.0 * p3 + p4);
  vec4 nextState = state + (h / 6.0) * (k1 + 2.0 * k2 + 2.0 * k3 + k4);
  nextState.z = clamp(nextState.z, 1e-5, PI - 1e-5);
  return nextState;
}

vec3 kerrDiskEmission(float r, float phi, float lambda, float spin, float crossingOrder) {
  float a = clamp(spin, 0.0, 0.998);
  float isco = kerrIsco(a);
  float safeR = max(r, isco + 1e-4);

  // Equatorial circular-orbit velocity and emitter clock rate in Kerr.
  float omega = 1.0 / (pow(safeR, 1.5) + a);
  float gTT = -(1.0 - 2.0 / safeR);
  float gTPhi = -2.0 * a / safeR;
  float gPhiPhi = safeR * safeR + a * a + 2.0 * a * a / safeR;
  float ut = inversesqrt(max(
    -(gTT + 2.0 * omega * gTPhi + omega * omega * gPhiPhi),
    1e-5
  ));
  float redshift = 1.0 / max(ut * (1.0 - omega * lambda), 0.025);
  redshift = clamp(redshift, 0.035, 3.0);

  // A reduced 2D resistive-MHD disk-patch texture supplies evolving
  // density, temperature, magnetic strength and current. Analytic radial
  // profiles tie that local fluid patch to the global Kerr disk geometry.
  float logRadius = log(safeR / isco);
  float orbitalRate = omega;
  float localTime = uTime * orbitalRate * 5.0;
  float shearAngle = phi - localTime;
  vec2 plasmaUv = vec2(
    clamp(logRadius / log(OUTER_DISK / isco), 0.0, 1.0),
    fract(phi / (2.0 * PI))
  );
  vec4 mhdState = texture(uPlasmaTexture, plasmaUv);
  float mhdDensity = mix(0.42, 1.58, mhdState.r);
  float mhdTemperature = mix(0.72, 1.30, mhdState.g);
  float mhdMagnetic = mix(0.55, 1.45, mhdState.b);
  float mhdCurrent = mix(0.65, 1.55, mhdState.a);
  float broad = fbm(vec3(logRadius * 5.0, phi * 4.0 - uTime * 0.04, uTime * 0.013));
  float fine = fbm(vec3(
    logRadius * 18.0 + 2.1,
    shearAngle * 19.0 + broad * 2.2,
    uTime * 0.055
  ));
  float micro = fbm(vec3(
    logRadius * 39.0 - 3.7,
    shearAngle * 43.0,
    -uTime * 0.11
  ));
  float filament = max(
    1.0 - smoothstep(0.018, 0.16, abs(fine - (0.18 + broad * 0.58))),
    mhdState.a * 0.82
  );
  float clump = clamp(
    smoothstep(0.22, 0.76, broad * 0.48 + fine * 0.38 + micro * 0.14)
      * 0.62 + mhdState.r * 0.38,
    0.0,
    1.0
  );
  float magneticLoop = 0.68 + 0.62 * abs(
    sin(phi * 2.7 + logRadius * 8.0 - localTime * 1.4)
      * cos(phi * 1.9 - logRadius * 5.0 + localTime)
  );

  float radialDensity = pow(isco / safeR, 1.18)
    * exp(-max(0.0, safeR - isco) / 58.0)
    * smoothstep(isco - 0.025, isco + 0.42, safeR);
  float density = radialDensity * mhdDensity
    * (0.58 + 0.82 * clump) * (0.88 + 0.22 * micro);
  float electronTemperature = 8.0 * pow(isco / safeR, 0.72)
    * (0.83 + 0.25 * filament + 0.12 * micro) * mhdTemperature;
  float plasmaBeta = 8.0;
  float magneticField = sqrt(max(density * electronTemperature / plasmaBeta, 1e-6))
    * magneticLoop * mhdMagnetic;
  float pitchSine = clamp(
    0.34 + 0.45 * filament + 0.14 * clump + 0.08 * (mhdCurrent - 1.0),
    0.08,
    0.98
  );

  // Thermal synchrotron-inspired spectral emissivity and an approximate
  // absorption/source-function blend for a finite-thickness disk atmosphere.
  float criticalFrequency = max(
    0.045,
    0.014 * magneticField * electronTemperature * electronTemperature * pitchSine
  );
  vec3 frequencies = vec3(0.11, 0.22, 0.40);
  vec3 synchrotron = exp(
    -1.8899 * pow(frequencies / criticalFrequency, vec3(1.0 / 3.0))
  );
  float sourceScale = density * magneticField * pitchSine * sqrt(electronTemperature);
  float thickness = max(0.035 * safeR, 0.08);
  float opticalDepth = clamp(density * thickness * 1.65, 0.0, 5.0);
  float transfer = 1.0 - exp(-opticalDepth);
  float thermalWeight = clamp(opticalDepth * 0.72, 0.0, 0.78);
  vec3 thermalContinuum = vec3(1.0, 0.29, 0.075)
    * pow(max(electronTemperature / 8.0, 0.0), 2.15);
  vec3 localSpectrum = mix(
    synchrotron * sourceScale,
    thermalContinuum * (0.26 + 0.12 * clump),
    thermalWeight
  );

  // A narrow, hotter inner-rim contribution restores the luminous structure
  // expected near the prograde ISCO without painting a screen-space ring.
  float innerRim = exp(-pow((safeR - isco) / 1.15, 2.0));
  float turbulentFlash = 0.5 + 0.5 * sin(phi * 17.0 - localTime * 2.2 + logRadius * 9.0);
  vec3 rimSpectrum = vec3(1.0, 0.40, 0.13)
    * innerRim * (0.10 + 0.16 * filament + 0.10 * turbulentFlash);
  localSpectrum += rimSpectrum * 0.095;

  float emissivity = transfer * 52.0;
  float relativisticBoost = pow(redshift, 4.0);
  float orbitalShearContrast = 0.72 + 0.55 * clump + 0.30 * filament;
  float finiteDiskEdge = smoothstep(isco, isco + 0.22, safeR)
    * (1.0 - smoothstep(OUTER_DISK - 2.0, OUTER_DISK, safeR));
  float highOrderTransmission = exp(-0.045 * max(0.0, crossingOrder - 1.0));
  float highOrderWeight = smoothstep(1.0, 3.0, crossingOrder);
  float highOrderVisibility = mix(1.0, uHighOrderGain, highOrderWeight);
  return localSpectrum * emissivity * relativisticBoost
    * orbitalShearContrast * finiteDiskEdge * highOrderTransmission
    * highOrderVisibility * uDiskExposure;
}

vec3 cameraRay(vec2 ndc, float aspect, float yaw, float pitch) {
  vec3 origin = vec3(
    sin(yaw) * cos(pitch),
    sin(pitch),
    cos(yaw) * cos(pitch)
  );
  vec3 forward = normalize(-origin);
  vec3 worldUp = vec3(0.0, 1.0, 0.0);
  vec3 right = normalize(cross(forward, worldUp));
  vec3 up = normalize(cross(right, forward));
  return normalize(forward + right * ndc.x * aspect * 0.60 + up * ndc.y * 0.60);
}

vec3 traceKerr(
  vec3 rayOrigin,
  vec3 initialDirection,
  float spin,
  int rayStepLimit
) {
  float a = clamp(spin, 0.0, 0.998);
  float rObserver = length(rayOrigin);
  float thetaObserver = acos(clamp(rayOrigin.y / rObserver, -1.0, 1.0));
  float phiObserver = atan(rayOrigin.x, rayOrigin.z);
  float sinObserver = max(sin(thetaObserver), 1e-5);
  float cosObserver = cos(thetaObserver);

  // Orthonormal spatial basis for the observer's ZAMO tetrad.
  vec3 radialBasis = normalize(rayOrigin);
  vec3 polarBasis = vec3(
    cosObserver * sin(phiObserver),
    -sinObserver,
    cosObserver * cos(phiObserver)
  );
  vec3 azimuthBasis = vec3(cos(phiObserver), 0.0, -sin(phiObserver));
  float localRadial = dot(initialDirection, radialBasis);
  float localPolar = dot(initialDirection, polarBasis);
  float localAzimuth = dot(initialDirection, azimuthBasis);

  float sigmaObserver = rObserver * rObserver + a * a * cosObserver * cosObserver;
  float deltaObserver = rObserver * rObserver - 2.0 * rObserver + a * a;
  float bigA = pow(rObserver * rObserver + a * a, 2.0)
    - a * a * deltaObserver * sinObserver * sinObserver;
  float lapse = sqrt(max(sigmaObserver * deltaObserver / bigA, 1e-8));
  float frameDragging = 2.0 * a * rObserver / bigA;
  float gPhiPhi = bigA * sinObserver * sinObserver / sigmaObserver;

  float pT = 1.0 / lapse;
  float pPhi = frameDragging / lapse + localAzimuth / sqrt(max(gPhiPhi, 1e-8));
  float pR = localRadial * sqrt(max(deltaObserver / sigmaObserver, 1e-8));
  float pTheta = localPolar / sqrt(sigmaObserver);

  float gTT = -(1.0 - 2.0 * rObserver / sigmaObserver);
  float gTPhi = -2.0 * a * rObserver * sinObserver * sinObserver / sigmaObserver;
  float covariantT = gTT * pT + gTPhi * pPhi;
  float covariantPhi = gTPhi * pT + gPhiPhi * pPhi;
  float photonEnergy = -covariantT;
  if (photonEnergy <= 1e-7) return vec3(0.0);

  float lambda = covariantPhi / photonEnergy;
  float covariantTheta = sigmaObserver * pTheta;
  float eta = covariantTheta * covariantTheta / (photonEnergy * photonEnergy)
    + cosObserver * cosObserver
      * (lambda * lambda / (sinObserver * sinObserver) - a * a);

  vec4 state = vec4(
    rObserver,
    sigmaObserver * pR / photonEnergy,
    thetaObserver,
    covariantTheta / photonEnergy
  );
  float phi = phiObserver;
  float horizon = kerrHorizon(a);
  float isco = kerrIsco(a);
  float diskCrossings = 0.0;
  bool captured = false;
  bool escaped = false;
  bool hitDisk = false;
  vec3 result = vec3(0.0);

  for (int stepIndex = 0; stepIndex < MAX_RAY_STEPS; stepIndex++) {
    if (stepIndex >= rayStepLimit) break;
    if (state.x <= horizon + 0.001) {
      captured = true;
      break;
    }
    if (state.x >= 82.0 && state.y > 0.0) {
      vec3 skyDirection = vec3(
        sin(state.z) * sin(phi),
        cos(state.z),
        sin(state.z) * cos(phi)
      );
      result = skyColor(skyDirection);
      escaped = true;
      break;
    }

    // Bound both radial and polar movement per integration step. Near a
    // spherical photon orbit, the radial velocity falls and the solver takes
    // small Mino-parameter steps, retaining higher-order winding information.
    float radialStep = 0.060 / max(abs(state.y), 1.0);
    float polarStep = 0.032 / max(abs(state.w), 0.35);
    float minoStep = clamp(min(radialStep, polarStep), 1e-7, 0.0025);
    float nextPhi = phi;
    vec4 nextState = integrateKerrStep(
      state, phi, minoStep, lambda, eta, a, nextPhi
    );

    if (nextState.x <= horizon + 0.001) {
      captured = true;
      break;
    }

    float previousThetaSide = state.z - 0.5 * PI;
    float nextThetaSide = nextState.z - 0.5 * PI;
    if (previousThetaSide * nextThetaSide < 0.0) {
      float crossingT = clamp(
        -previousThetaSide / (nextThetaSide - previousThetaSide),
        0.0,
        1.0
      );
      float crossingRadius = mix(state.x, nextState.x, crossingT);
      float crossingPhi = mix(phi, nextPhi, crossingT);
      diskCrossings += 1.0;

      // Disk intersections are tested on every equatorial crossing. Rays
      // therefore resolve direct, lensed and higher-order disk images rather
      // than stopping at the first crossing inside the central hole.
      if (crossingRadius >= isco && crossingRadius <= OUTER_DISK) {
        result = kerrDiskEmission(
          crossingRadius,
          crossingPhi,
          lambda,
          a,
          diskCrossings
        );
        hitDisk = true;
        break;
      }
      if (diskCrossings >= float(MAX_DISK_CROSSINGS)) break;
    }

    state = nextState;
    phi = nextPhi;
  }

  if (captured) return vec3(0.0);
  if (hitDisk || escaped) return result;
  // A ray that remains trapped near an unstable photon orbit after exhausting
  // the budget contributes no artificial circular halo.
  return vec3(0.0);
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float spin = clamp(uSpin, 0.0, 0.998);
  vec3 rayOrigin = vec3(
    sin(uYaw) * cos(uPitch) * uDistance,
    sin(uPitch) * uDistance,
    cos(uYaw) * cos(uPitch) * uDistance
  );
  vec3 direction = cameraRay(ndc, aspect, uYaw, uPitch);

  // Each output fragment traces its own Kerr null geodesic through the
  // separated radial and polar Carter potentials.
  vec3 color = traceKerr(rayOrigin, direction, spin, uRayStepLimit);
  float vignette = 1.0 - smoothstep(0.24, 1.46, dot(ndc, ndc));
  color *= mix(0.56, 1.0, vignette);
  color = mix(color, vec3(0.0), clamp(uFade, 0.0, 1.0));
  outColor = vec4(max(color, vec3(0.0)), 1.0);
}
`;
