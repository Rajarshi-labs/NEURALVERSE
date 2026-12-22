import{n as e}from"./rolldown-runtime-Dl_DZoUm.js";import{n as t,r as n,t as r}from"./react-vendor-BwYW3HXU.js";import{a as i,i as a,n as o,o as s,r as c,t as l}from"./icons-vendor-CNGamn1e.js";import{$t as u,B as d,Dn as f,E as p,En as m,F as h,G as g,J as _,L as v,P as ee,Q as y,S as te,Xt as ne,Y as b,_t as re,an as ie,at as x,cn as S,ct as C,d as ae,f as w,i as oe,it as T,j as E,l as D,lt as O,m as k,mn as se,n as ce,o as A,pn as j,rt as M,s as N,sn as le,st as ue,un as P,ut as de,vn as et,y as F}from"./three-vendor-rH9ubA2u.js";import{t as tt}from"./three-vendor-BsxhzA5j.js";import{a as nt,i as rt,n as it,o as at,r as ot,t as I}from"./three-vendor-CzklJaxS.js";(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n)}})();var L=e(n(),1),R=e(t(),1),st=`
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`,ct=`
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
`,z=Math.PI*2,lt=class{size;dx;time=0;vorticity;vorticityNext;streamFunction;streamScratch;vectorPotential;vectorPotentialNext;density;densityNext;temperature;temperatureNext;velocityX;velocityY;magneticX;magneticY;current;textureData;constructor(e=64){if(!Number.isInteger(e)||e<16||e>256)throw RangeError(`Shearing-box grid size must be an integer from 16 to 256.`);this.size=e,this.dx=1/e;let t=e*e;this.vorticity=new Float32Array(t),this.vorticityNext=new Float32Array(t),this.streamFunction=new Float32Array(t),this.streamScratch=new Float32Array(t),this.vectorPotential=new Float32Array(t),this.vectorPotentialNext=new Float32Array(t),this.density=new Float32Array(t),this.densityNext=new Float32Array(t),this.temperature=new Float32Array(t),this.temperatureNext=new Float32Array(t),this.velocityX=new Float32Array(t),this.velocityY=new Float32Array(t),this.magneticX=new Float32Array(t),this.magneticY=new Float32Array(t),this.current=new Float32Array(t),this.textureData=new Uint8Array(t*4),this.initializeFields(),this.solveStreamFunction(),this.deriveVelocityAndMagneticField(),this.encodeTexture()}step(e){if(!Number.isFinite(e)||e<=0)return this.textureData;let t=Math.min(e,.05),n=Math.max(1,Math.ceil(t/.004)),r=t/n;for(let e=0;e<n;e+=1)this.solveStreamFunction(),this.deriveVelocityAndMagneticField(),this.advanceFields(r),this.time+=r;return this.solveStreamFunction(),this.deriveVelocityAndMagneticField(),this.encodeTexture(),this.textureData}getTextureData(){return this.textureData}initializeFields(){let e=this.size;for(let t=0;t<e;t+=1)for(let n=0;n<e;n+=1){let r=n+t*e,i=n/e,a=t/e,o=z*(2*i+3*a),s=z*(3*i-2*a);this.vorticity[r]=3.2*Math.sin(z*2*i)*Math.sin(z*3*a)+1.15*Math.cos(z*3*i+z*a),this.vectorPotential[r]=.055*Math.sin(o)+.028*Math.cos(s),this.density[r]=1+.18*Math.cos(z*i*2)+.08*Math.sin(z*a*3),this.temperature[r]=1+.14*Math.sin(z*i)+.06*Math.cos(z*a*2)}}index(e,t){let n=this.size;return(e+n)%n+(t+n)%n*n}solveStreamFunction(){let e=this.size,t=this.dx*this.dx,n=this.streamFunction,r=this.streamScratch;for(let i=0;i<18;i+=1){for(let i=0;i<e;i+=1)for(let a=0;a<e;a+=1){let e=this.index(a,i),o=n[this.index(a-1,i)]+n[this.index(a+1,i)]+n[this.index(a,i-1)]+n[this.index(a,i+1)];r[e]=.25*(o+t*this.vorticity[e])}let i=n;n=r,r=i}this.streamFunction=n,this.streamScratch=r}deriveVelocityAndMagneticField(){let e=this.size,t=.5/this.dx,n=1/(this.dx*this.dx);for(let r=0;r<e;r+=1)for(let i=0;i<e;i+=1){let a=this.index(i,r),o=this.index(i-1,r),s=this.index(i+1,r),c=this.index(i,r-1),l=this.index(i,r+1),u=(this.streamFunction[s]-this.streamFunction[o])*t,d=(this.streamFunction[l]-this.streamFunction[c])*t,f=(this.vectorPotential[s]-this.vectorPotential[o])*t,p=(this.vectorPotential[l]-this.vectorPotential[c])*t,m=(this.vectorPotential[o]+this.vectorPotential[s]+this.vectorPotential[c]+this.vectorPotential[l]-4*this.vectorPotential[a])*n;this.velocityX[a]=d,this.velocityY[a]=-u-.72*Math.sin(z*i/e),this.magneticX[a]=p,this.magneticY[a]=-f,this.current[a]=-m}}advanceFields(e){let t=this.size,n=.5/this.dx,r=1/(this.dx*this.dx),i=85e-5;for(let a=0;a<t;a+=1)for(let o=0;o<t;o+=1){let s=this.index(o,a),c=this.index(o-1,a),l=this.index(o+1,a),u=this.index(o,a-1),d=this.index(o,a+1),f=(this.vorticity[l]-this.vorticity[c])*n,p=(this.vorticity[d]-this.vorticity[u])*n,m=(this.current[l]-this.current[c])*n,h=(this.current[d]-this.current[u])*n,g=(this.vectorPotential[l]-this.vectorPotential[c])*n,_=(this.vectorPotential[d]-this.vectorPotential[u])*n,v=(this.density[l]-this.density[c])*n,ee=(this.density[d]-this.density[u])*n,y=(this.temperature[l]-this.temperature[c])*n,te=(this.temperature[d]-this.temperature[u])*n,ne=(this.vorticity[c]+this.vorticity[l]+this.vorticity[u]+this.vorticity[d]-4*this.vorticity[s])*r,b=(this.vectorPotential[c]+this.vectorPotential[l]+this.vectorPotential[u]+this.vectorPotential[d]-4*this.vectorPotential[s])*r,re=(this.density[c]+this.density[l]+this.density[u]+this.density[d]-4*this.density[s])*r,ie=(this.temperature[c]+this.temperature[l]+this.temperature[u]+this.temperature[d]-4*this.temperature[s])*r,x=this.velocityX[s],S=this.velocityY[s],C=this.magneticX[s],ae=this.magneticY[s],w=x*f+S*p,oe=C*m+ae*h,T=.16*Math.sin(z*2*o/t)*Math.cos(z*3*a/t+this.time*.55);this.vorticityNext[s]=B(this.vorticity[s]+e*(-w+oe+.0011*ne+T),-36,36);let E=x*g+S*_;this.vectorPotentialNext[s]=B(this.vectorPotential[s]+e*(-E+75e-5*b),-1.5,1.5);let D=x*v+S*ee;this.densityNext[s]=B(this.density[s]+e*(-D+i*re),.22,2.5);let O=x*y+S*te,k=1+.13*Math.sin(z*o/t);this.temperatureNext[s]=B(this.temperature[s]+e*(-O+i*ie-.12*(this.temperature[s]-k)),.28,2)}this.swap(`vorticity`),this.swap(`vectorPotential`),this.swap(`density`),this.swap(`temperature`)}swap(e){if(e===`vorticity`){let e=this.vorticity;this.vorticity=this.vorticityNext,this.vorticityNext=e}else if(e===`vectorPotential`){let e=this.vectorPotential;this.vectorPotential=this.vectorPotentialNext,this.vectorPotentialNext=e}else if(e===`density`){let e=this.density;this.density=this.densityNext,this.densityNext=e}else{let e=this.temperature;this.temperature=this.temperatureNext,this.temperatureNext=e}}encodeTexture(){let e=this.size;for(let t=0;t<e*e;t+=1){let e=B(this.density[t]/2.5,0,1),n=B(this.temperature[t]/2,0,1),r=B(Math.hypot(this.magneticX[t],this.magneticY[t])/1.15,0,1),i=B(Math.abs(this.current[t])/32,0,1),a=t*4;this.textureData[a]=Math.round(e*255),this.textureData[a+1]=Math.round(n*255),this.textureData[a+2]=Math.round(r*255),this.textureData[a+3]=Math.round(i*255)}}};function B(e,t,n){return Math.max(t,Math.min(n,e))}var V=[[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]],ut={xy:0,xz:0,xw:0,yz:0,yw:0,zw:0},dt={vertices:!0,edges:!0,cells:!1,slice:!0,axes:!1},H=(e,t)=>e>>t&1,U=(e,t)=>H(e,t)?1:-1;function W(){return Array.from({length:16},(e,t)=>[U(t,0),U(t,1),U(t,2),U(t,3)])}function en(){let e=[];for(let t=0;t<16;t+=1)for(let n=t+1;n<16;n+=1){let r=t^n;r&r-1||e.push([t,n])}return e}function G(e){return Array.from({length:8},(t,n)=>[U(n,0),U(n,1),U(n,2),e])}function K(){let e=[];for(let t=0;t<8;t+=1)for(let n=t+1;n<8;n+=1){let r=t^n;r&r-1||e.push([t,n])}return e}function q(e,t,n,r){let i=[...e],a=Math.cos(r),o=Math.sin(r),s=e[t],c=e[n];return i[t]=a*s-o*c,i[n]=o*s+a*c,i}function J(e,t,n,r,i,a=ut){let o=[...e];return o=q(o,0,1,t*.045+a.xy),o=q(o,0,2,t*.031+i*.22+a.xz),o=q(o,0,3,t*.086+n*.55+a.xw),o=q(o,1,2,t*.053+r*.24+a.yz),o=q(o,1,3,t*.067+r*.42+a.yw),o=q(o,2,3,t*.059+i*.36+a.zw)}function tn(e,t){let n=5.2,r=n/Math.max(1.15,n-e[3]);return new f(e[0]*r*t,e[1]*r*t,e[2]*r*t)}function Y(e,t,n){let r=n.clone().sub(t),i=Math.max(.001,r.length());e.position.copy(t).add(n).multiplyScalar(.5),e.quaternion.setFromUnitVectors(new f(0,1,0),r.normalize()),e.scale.set(1,i,1),e.updateMatrix()}function X(){let e=[],t=[[-1,-1],[1,-1],[1,1],[-1,1]],n=e=>e.reduce((e,t,n)=>e|(t>0?1<<n:0),0);for(let r=0;r<4;r+=1)for(let i=r+1;i<4;i+=1){let a=[0,1,2,3].filter(e=>e!==r&&e!==i);for(let o of[-1,1])for(let s of[-1,1])e.push(t.map(([e,t])=>{let c=[0,0,0,0];return c[r]=o,c[i]=s,c[a[0]]=e,c[a[1]]=t,n(c)}))}return e}function nn(e){let t=g.clamp(e,-1,1);return Math.sqrt(Math.max(0,1-t*t))}var Z=`
varying vec3 vLocalPosition;
varying vec3 vViewNormal;
varying vec3 vViewPosition;
void main() {
  vLocalPosition = position;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPosition.xyz;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPosition;
}
`,Q=`
precision highp float;
uniform float uTime;
uniform float uSlice;
uniform float uEventTime;
uniform vec3 uCameraLocal;
varying vec3 vLocalPosition;
varying vec3 vViewNormal;
varying vec3 vViewPosition;

float hash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash3(i);
  float n100 = hash3(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash3(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash3(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash3(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash3(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash3(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash3(i + vec3(1.0, 1.0, 1.0));
  float x00 = mix(n000, n100, f.x);
  float x10 = mix(n010, n110, f.x);
  float x01 = mix(n001, n101, f.x);
  float x11 = mix(n011, n111, f.x);
  return mix(mix(x00, x10, f.y), mix(x01, x11, f.y), f.z);
}

float fbm3(vec3 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int octave = 0; octave < 4; octave++) {
    value += noise3(p) * amplitude;
    p *= 2.02;
    amplitude *= 0.48;
  }
  return value;
}

void main() {
  // Integrate the interior of the current 3D cross-section of the 4D field.
  vec3 rayOrigin = uCameraLocal;
  vec3 rayDirection = normalize(vLocalPosition - rayOrigin);
  float b = dot(rayOrigin, rayDirection);
  float c = dot(rayOrigin, rayOrigin) - 1.0;
  float discriminant = b * b - c;
  if (discriminant <= 0.0) discard;

  float root = sqrt(discriminant);
  float tNear = -b - root;
  float tFar = -b + root;
  float tStart = max(tNear, 0.0);
  float segmentLength = max(0.0, tFar - tStart);
  if (segmentLength <= 0.0001) discard;

  vec3 radiance = vec3(0.0);
  float transmittance = 1.0;
  const int VOLUME_STEPS = 96;
  float stepLength = segmentLength / float(VOLUME_STEPS);
  float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  float temporalPhase = uTime * 0.035 + uEventTime * 2.6 + uSlice * 0.9;

  for (int i = 0; i < VOLUME_STEPS; i++) {
    float alongRay = tStart + (float(i) + jitter) * stepLength;
    vec3 p = rayOrigin + rayDirection * alongRay;

    // Organic, slowly advecting domain warp replaces the previous cross-hatched
    // sine lattice. Four-octave 3D value noise creates broad cloud masses.
    vec3 warp = vec3(
      fbm3(p * 2.15 + vec3(temporalPhase, 2.7, 0.0)),
      fbm3(p * 2.0 + vec3(4.1, -temporalPhase * 0.72, 1.6)),
      fbm3(p * 2.25 + vec3(1.2, 3.4, temporalPhase * 0.58))
    );
    vec3 q = p * 3.15 + (warp - 0.5) * 2.1;
    float cloudA = fbm3(q * 1.45 + vec3(0.0, temporalPhase * 0.24, 0.0));
    float cloudB = fbm3(q * 3.1 + vec3(temporalPhase * 0.8, 5.2, -2.1));
    float cloudC = fbm3(q * 6.2 + vec3(-2.3, temporalPhase * 1.2, 4.8));

    // Sparse filaments are extracted from noise ridges instead of intersecting
    // periodic waves, so they follow the larger cloud forms.
    float ridge = 1.0 - abs(cloudB * 2.0 - 1.0);
    ridge = pow(clamp(ridge, 0.0, 1.0), 9.0);
    float microRidge = 1.0 - abs(cloudC * 2.0 - 1.0);
    microRidge = pow(clamp(microRidge, 0.0, 1.0), 15.0);
    float radius = length(p);
    float boundary = 1.0 - smoothstep(0.55, 1.02, radius);

    float cloudBody = smoothstep(0.34, 0.72, cloudA);
    float density = (cloudBody * 0.24 + ridge * 0.29 + microRidge * 0.19) * boundary;
    density = clamp(density, 0.0, 0.72);

    vec3 abyss = vec3(0.002, 0.008, 0.018);
    vec3 deepTeal = vec3(0.009, 0.060, 0.095);
    vec3 plasma = vec3(0.025, 0.24, 0.34);
    vec3 ice = vec3(0.16, 0.48, 0.60);
    vec3 champagne = vec3(0.58, 0.34, 0.19);
    vec3 sampleColor = mix(abyss, deepTeal, cloudBody);
    sampleColor = mix(sampleColor, plasma, ridge * 0.72);
    sampleColor = mix(sampleColor, ice, microRidge * 0.52);
    sampleColor = mix(sampleColor, champagne, ridge * microRidge * 0.24);

    vec3 lightDirection = normalize(vec3(-0.48, 0.68, 0.55));
    float phaseAngle = max(0.0, dot(-rayDirection, lightDirection));
    float phaseLight = 0.46 + 0.54 * pow(phaseAngle, 2.0);
    float localLight = 0.48 + 0.52 * max(0.0, dot(normalize(p + vec3(0.15, 0.35, 0.10)), lightDirection));
    vec3 emission = plasma * ridge * 0.78
                  + ice * microRidge * 1.15
                  + champagne * ridge * microRidge * 0.32;
    vec3 scattered = sampleColor * phaseLight * localLight * 1.22 + emission;
    float sampleAlpha = 1.0 - exp(-density * stepLength * 0.96);
    radiance += transmittance * scattered * sampleAlpha;
    transmittance *= 1.0 - sampleAlpha;
  }

  vec3 N = normalize(vViewNormal);
  vec3 V = normalize(vViewPosition);
  float ndv = max(0.0, dot(N, V));
  float rim = pow(1.0 - ndv, 2.8);
  float outerRim = pow(1.0 - ndv, 6.0);
  vec3 lightDirection = normalize(vec3(-0.48, 0.68, 0.55));
  float specular = pow(max(0.0, dot(reflect(-lightDirection, N), V)), 42.0);

  vec3 linearColor = radiance * 3.15;
  float luminance = dot(linearColor, vec3(0.2126, 0.7152, 0.0722));
  float shoulder = 1.0 / (1.0 + luminance * 0.58);
  vec3 color = linearColor * shoulder;
  color += vec3(0.008, 0.052, 0.078) * rim * 0.58;
  color += vec3(0.035, 0.16, 0.23) * outerRim * 0.52;
  color += vec3(0.22, 0.40, 0.44) * specular * 0.13;
  gl_FragColor = vec4(color, 1.0);
}
`,rn=`
varying vec3 vViewNormal;
varying vec3 vViewDirection;
varying vec3 vLocalPosition;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewNormal = normalize(normalMatrix * normal);
  vViewDirection = normalize(-mvPosition.xyz);
  vLocalPosition = position;
  gl_Position = projectionMatrix * mvPosition;
}
`,an=`
precision highp float;
uniform float uTime;
uniform float uEventTime;
varying vec3 vViewNormal;
varying vec3 vViewDirection;
varying vec3 vLocalPosition;
void main() {
  vec3 N = normalize(vViewNormal);
  vec3 V = normalize(vViewDirection);
  float rim = pow(1.0 - max(0.0, dot(N, V)), 2.35);
  float outerRim = pow(1.0 - max(0.0, dot(N, V)), 5.5);
  float longitude = atan(vLocalPosition.z, vLocalPosition.x);
  float latitude = asin(clamp(vLocalPosition.y, -1.0, 1.0));
  float wave = 0.5 + 0.5 * sin(longitude * 11.0 + latitude * 7.0 - uTime * 0.16 + uEventTime * 3.0);
  float filaments = pow(wave, 5.0);
  vec3 cyan = vec3(0.018, 0.14, 0.23);
  vec3 ice = vec3(0.12, 0.38, 0.49);
  vec3 gold = vec3(0.43, 0.27, 0.16);
  vec3 color = mix(cyan, ice, outerRim * 0.7 + filaments * 0.12);
  color = mix(color, gold, filaments * rim * 0.18 + uEventTime * 0.025);
  float alpha = rim * 0.20 + outerRim * 0.11 + filaments * rim * 0.055;
  gl_FragColor = vec4(color * (0.48 + rim * 0.88), clamp(alpha, 0.0, 0.30));
}
`,on=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,sn=`
precision highp float;
uniform float uTime;
uniform float uEventTime;
varying vec2 vUv;

float hash2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm2(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int octave = 0; octave < 6; octave++) {
    value += noise2(p) * amplitude;
    p *= 2.03;
    amplitude *= 0.48;
  }
  return value;
}
void main() {
  vec2 p = (vUv - 0.5) * vec2(1.65, 1.0);
  float drift = uTime * 0.004 + uEventTime * 0.10;
  float broad = fbm2(p * 3.0 + vec2(drift, -drift * 0.37));
  float detail = fbm2(p * 8.0 + vec2(-drift * 0.55, drift));
  float filament = pow(max(0.0, sin((p.x * 5.2 + p.y * 2.7 + broad * 4.5) * 3.14159)), 3.0);
  float cloud = smoothstep(0.49, 0.84, broad * 0.70 + detail * 0.24 + filament * 0.10);
  float mask = exp(-dot(p * vec2(0.72, 1.1), p * vec2(0.72, 1.1)) * 1.2);
  vec3 navy = vec3(0.002, 0.006, 0.014);
  vec3 blue = vec3(0.008, 0.035, 0.075);
  vec3 teal = vec3(0.012, 0.075, 0.095);
  vec3 amber = vec3(0.085, 0.040, 0.020);
  vec3 color = navy;
  color += blue * cloud * mask * 0.58;
  color += teal * smoothstep(0.52, 0.86, detail) * mask * 0.28;
  color += amber * smoothstep(0.62, 0.90, broad + filament * 0.08) * mask * 0.10;
  float vignette = 1.0 - smoothstep(0.18, 1.12, length(p * vec2(0.8, 1.1)));
  color *= 0.52 + vignette * 0.48;
  gl_FragColor = vec4(color, 1.0);
}
`,cn=`
varying vec2 vUv;
varying vec3 vLocalPosition;
void main() {
  vUv = uv;
  vLocalPosition = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,ln=`
precision highp float;
uniform float uTime;
uniform float uEventTime;
uniform vec3 uTint;
varying vec2 vUv;
varying vec3 vLocalPosition;

float beamNoise(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
void main() {
  float axial = clamp(vUv.y, 0.0, 1.0);
  float localRadius = max(0.045, (1.0 - axial) * 5.4);
  float radial = length(vLocalPosition.xz) / localRadius;
  float edgeFade = 1.0 - smoothstep(0.26, 1.0, radial);
  float axialFade = smoothstep(0.015, 0.18, axial) * (1.0 - smoothstep(0.72, 1.0, axial));
  float turbulence = beamNoise(vec3(vUv * 28.0, uTime * 0.12));
  float filaments = 0.72 + 0.28 * sin(vUv.x * 74.0 + vUv.y * 19.0 - uTime * 0.7 + uEventTime * 2.8);
  float density = edgeFade * axialFade * filaments * (0.62 + turbulence * 0.38);
  float alpha = density * 0.105;
  vec3 color = uTint * (1.15 + turbulence * 0.32);
  gl_FragColor = vec4(color, alpha);
}
`,un=class{scene=new le;camera=new x(48,1,.1,260);controls;hypercubeVertices=W();hypercubeEdges=en();cubeVertices=G(0);cubeEdges=K();hypercubeFaces=X();dummy=new M;edgeGeometry=new F(.017,.017,1,16,1,!1);nodeGeometry=new P(.06,24,18);edgeMaterial=new y({color:0xffffff,metalness:.58,roughness:.24,emissive:1721943,emissiveIntensity:1.72,toneMapped:!1});nodeMaterial=new y({color:0xffffff,metalness:.36,roughness:.19,emissive:3234664,emissiveIntensity:1.88,toneMapped:!1});tesseractEdges;tesseractNodes;sliceEdges;sliceNodes;sliceEdgeMaterial;sliceNodeMaterial;cellFaceGeometry;cellFaceMaterial;cellFaces;coordinateAxes;hypersphere;hypersphereAura;auraUniforms;hypersphereUniforms;orbitRings;temporalTrack;temporalCursor;temporalCursorHalo;temporalEchoes=[];temporalEchoMaterials=[];volumetricBeams=[];beamUniforms=[];beamGeometry;nebula;nebulaUniforms;starfield;dust;terminal;cold=new w(8107974);warm=new w(0xe0bc89);color=new w;cameraWorldPosition=new f;cameraTransition=null;constructor(e){this.scene.background=new w(66570),this.scene.fog=new E(198674,55e-5),this.camera.position.set(0,.08,15.8),this.nebulaUniforms={uTime:{value:0},uEventTime:{value:0}};let t=new S({uniforms:this.nebulaUniforms,vertexShader:on,fragmentShader:sn,depthWrite:!1,side:2,toneMapped:!1});this.nebula=new _(new ue(150,96),t),this.nebula.position.set(0,0,-58),this.nebula.frustumCulled=!1,this.scene.add(this.nebula),this.camera.lookAt(0,0,0),this.coordinateAxes=[new oe(new f(1,0,0),new f(0,0,0),2.2,0xe77878,.24,.12),new oe(new f(0,1,0),new f(0,0,0),2.2,8636570,.24,.12),new oe(new f(0,0,1),new f(0,0,0),2.2,8632815,.24,.12),new oe(new f(1,1,1).normalize(),new f(0,0,0),2.2,0xe6bd86,.24,.12)],this.coordinateAxes.forEach(e=>{e.visible=!1,e.renderOrder=10,this.scene.add(e)}),this.scene.add(new ce(7902374,.23));let n=new C(7849172,38,65,1.8);n.position.set(-8,7,10);let r=new C(0xd4a675,22,52,1.7);r.position.set(8,-5,-8);let i=new C(4352687,26,70,1.5);i.position.set(0,3,-18),this.scene.add(n,r,i),this.beamGeometry=new k(5.4,25,128,24,!0),[{source:new f(-10,8,15),tint:new w(4955576)},{source:new f(11,5,10),tint:new w(0xb38a62)},{source:new f(0,-11,-13),tint:new w(4353950)}].forEach(({source:e,tint:t})=>{let n=new f(0,0,0),r=n.clone().sub(e).normalize(),i={uTime:{value:0},uEventTime:{value:0},uTint:{value:t}},a=new S({uniforms:i,vertexShader:cn,fragmentShader:ln,transparent:!0,blending:2,depthWrite:!1,side:2,toneMapped:!1}),o=new _(this.beamGeometry,a);o.position.copy(e).add(n).multiplyScalar(.5),o.quaternion.setFromUnitVectors(new f(0,1,0),r),o.renderOrder=2,this.volumetricBeams.push(o),this.beamUniforms.push(i),this.scene.add(o)}),this.tesseractEdges=new v(this.edgeGeometry,this.edgeMaterial,this.hypercubeEdges.length),this.tesseractEdges.instanceMatrix.setUsage(p),this.hypercubeEdges.forEach(([e,t],n)=>{(e^t)===8?this.color.set(0xe8c28e).multiplyScalar(1.18):e>=8?this.color.set(0xb2d9d9).multiplyScalar(1.05):this.color.set(4685716).multiplyScalar(.82),this.tesseractEdges.setColorAt(n,this.color)}),this.tesseractEdges.instanceColor&&this.tesseractEdges.instanceColor.setUsage(p),this.scene.add(this.tesseractEdges),this.tesseractNodes=new v(this.nodeGeometry,this.nodeMaterial,this.hypercubeVertices.length),this.tesseractNodes.instanceMatrix.setUsage(p),this.hypercubeVertices.forEach((e,t)=>{this.color.copy(e[3]>0?this.warm:this.cold),this.tesseractNodes.setColorAt(t,this.color)}),this.tesseractNodes.instanceColor&&this.tesseractNodes.instanceColor.setUsage(p),this.scene.add(this.tesseractNodes),this.sliceEdgeMaterial=new b({color:9559011,transparent:!0,opacity:.96,toneMapped:!1}),this.sliceNodeMaterial=new b({color:0xf0c58d,toneMapped:!1}),this.sliceEdges=new v(this.edgeGeometry,this.sliceEdgeMaterial,this.cubeEdges.length),this.sliceEdges.instanceMatrix.setUsage(p),this.sliceEdges.frustumCulled=!1,this.sliceEdges.renderOrder=5,this.sliceNodes=new v(this.nodeGeometry,this.sliceNodeMaterial,this.cubeVertices.length),this.sliceNodes.instanceMatrix.setUsage(p),this.sliceNodes.frustumCulled=!1,this.sliceNodes.renderOrder=6,this.scene.add(this.sliceEdges,this.sliceNodes),this.cellFaceGeometry=new N,this.cellFaceGeometry.setAttribute(`position`,new A(new Float32Array(this.hypercubeFaces.length*4*3),3));let a=[];this.hypercubeFaces.forEach((e,t)=>{let n=t*4;a.push(n,n+1,n+2,n,n+2,n+3)}),this.cellFaceGeometry.setIndex(a),this.cellFaceMaterial=new b({color:5740714,transparent:!0,opacity:.052,side:2,depthWrite:!1,blending:2,toneMapped:!1}),this.cellFaces=new _(this.cellFaceGeometry,this.cellFaceMaterial),this.cellFaces.visible=!1,this.cellFaces.frustumCulled=!1,this.cellFaces.renderOrder=1,this.scene.add(this.cellFaces),[{opacity:.032,color:6793661},{opacity:.012,color:0xc4a078}].forEach(({opacity:e,color:t})=>{let n=new b({color:t,transparent:!0,opacity:e,blending:2,depthWrite:!1,toneMapped:!1}),r=new v(this.edgeGeometry,n,this.hypercubeEdges.length);r.instanceMatrix.setUsage(p),this.temporalEchoes.push(r),this.temporalEchoMaterials.push(n),this.scene.add(r)});let o=new P(1,256,160);this.hypersphereUniforms={uTime:{value:0},uSlice:{value:0},uEventTime:{value:0},uCameraLocal:{value:new f(0,0,20)}};let s=new S({uniforms:this.hypersphereUniforms,vertexShader:Z,fragmentShader:Q,transparent:!1,depthWrite:!0,side:2,blending:1});this.hypersphere=new _(o,s),this.hypersphere.frustumCulled=!1,this.hypersphere.renderOrder=8,this.scene.add(this.hypersphere),this.auraUniforms={uTime:{value:0},uEventTime:{value:0}};let c=new S({uniforms:this.auraUniforms,vertexShader:rn,fragmentShader:an,transparent:!0,depthWrite:!1,side:2,blending:2,toneMapped:!1});this.hypersphereAura=new _(new P(1,160,96),c),this.hypersphereAura.renderOrder=7,this.hypersphereAura.frustumCulled=!1,this.scene.add(this.hypersphereAura),this.orbitRings=new h,this.orbitRings.position.set(0,0,-5.6),this.orbitRings.rotation.set(.1,-.12,.035);let l=new _(new j(4.92,.018,12,280,Math.PI*1.42),new b({color:9156804,transparent:!0,opacity:.18,toneMapped:!1,depthWrite:!1}));l.scale.set(1.08,.92,1);let u=new _(new j(5.1,.052,10,280,Math.PI*1.5),new b({color:4685722,transparent:!0,opacity:.045,blending:2,toneMapped:!1,depthWrite:!1}));u.scale.set(1.08,.92,1),this.orbitRings.add(l,u),this.scene.add(this.orbitRings),this.temporalTrack=new h;let d=[new f(-9,-1.4,-3.2),new f(-7,2.7,-4),new f(-4,3.5,-4.8),new f(-1.1,1.7,-5.2),new f(1.7,-1.6,-5.2),new f(4.8,-3,-4.7),new f(7.8,-.8,-3.8),new f(9.2,1.8,-3)],m=new D(d,!1,`catmullrom`,.5),g=new _(new se(m,220,.012,7,!1),new b({color:9549242,transparent:!0,opacity:.3,toneMapped:!1,depthWrite:!1}));this.temporalTrack.add(g);let ee=new P(.038,12,10),y=new b({color:7577258,transparent:!0,opacity:.56,toneMapped:!1});for(let e=0;e<=12;e+=1){let t=new _(ee,y);t.position.copy(m.getPoint(e/12)),t.scale.setScalar(e===6?1.6:.75),this.temporalTrack.add(t)}this.temporalCursor=new _(new P(.095,20,14),new b({color:0xf0c58d,toneMapped:!1})),this.temporalCursorHalo=new _(new j(.17,.008,7,40),new b({color:0xd6ae7c,transparent:!0,opacity:.72,toneMapped:!1})),this.temporalCursorHalo.rotation.x=Math.PI*.5,this.temporalTrack.add(this.temporalCursor,this.temporalCursorHalo),this.temporalTrack.userData.temporalCurve=m,this.scene.add(this.temporalTrack),this.terminal=new h,this.terminal.position.set(0,0,-24);let te=new _(new j(1.15,.018,8,96),new b({color:0xc5d8d7,toneMapped:!1}));te.scale.set(1,.84,1);let ne=new _(new j(1.32,.045,8,96),new b({color:5084072,transparent:!0,opacity:.23,toneMapped:!1}));ne.scale.set(1,.84,1);let re=new _(new P(.075,20,16),new b({color:0xe3c9a0,toneMapped:!1}));re.position.z=-.08,this.terminal.add(te,ne,re),this.scene.add(this.terminal);let ie=6200,x=new Float32Array(ie*3),ae=92471,T=()=>(ae=ae*1664525+0x3c6ef35f>>>0)/4294967296;for(let e=0;e<ie;e+=1)x[e*3]=(T()-.5)*150,x[e*3+1]=(T()-.5)*100,x[e*3+2]=35-T()*100;let M=new N;M.setAttribute(`position`,new A(x,3));let le=new de({color:0x9bb6c1,size:.026,transparent:!0,opacity:.38,depthWrite:!1,sizeAttenuation:!0});this.starfield=new O(M,le),this.starfield.frustumCulled=!1,this.scene.add(this.starfield);let et=3200,F=new Float32Array(et*3);for(let e=0;e<et;e+=1){let t=T()*Math.PI*2,n=7.2+T()*15.5;F[e*3]=Math.cos(t)*n,F[e*3+1]=(T()-.5)*18,F[e*3+2]=Math.sin(t)*n-T()*22}let tt=new N;tt.setAttribute(`position`,new A(F,3));let nt=new de({color:7052459,size:.034,transparent:!0,opacity:.2,depthWrite:!1,sizeAttenuation:!0});this.dust=new O(tt,nt),this.dust.frustumCulled=!1,this.scene.add(this.dust),this.controls=new I(this.camera,e),this.controls.movementSpeed=2.8,this.controls.rollSpeed=.018,this.controls.dragToLook=!0,this.controls.autoForward=!1,this.controls.enabled=!1}update(e,t,n,r=ut,i=dt){let a=g.clamp(n,-1,1);this.tesseractEdges.visible=i.edges,this.tesseractNodes.visible=i.vertices,this.cellFaces.visible=i.cells,this.coordinateAxes.forEach((e,t)=>{let n=V[t];if(!n)return;let o=tn(J(n,a*Math.PI*1.6,.1+Math.sin(a*Math.PI*.52)*.035,.08+Math.sin(a*Math.PI*.43+1.1)*.03,.06+Math.sin(a*Math.PI*.38+2)*.025,r),2.2),s=o.length();s>1e-4&&(e.position.set(0,0,0),e.setDirection(o.normalize()),e.setLength(s,.24,.12)),e.visible=i.axes}),this.updateCameraTransition(e);let o=a*Math.PI*1.6,s=.1+Math.sin(a*Math.PI*.52)*.035,c=.08+Math.sin(a*Math.PI*.43+1.1)*.03,l=.06+Math.sin(a*Math.PI*.38+2)*.025,u=this.hypercubeVertices.map(e=>tn(J(e,o,s,c,l,r),2.92)),d=this.cellFaceGeometry.getAttribute(`position`);this.hypercubeFaces.forEach((e,t)=>{e.forEach((e,n)=>{let r=u[e];d.setXYZ(t*4+n,r.x,r.y,r.z)})}),d.needsUpdate=!0,this.cellFaceGeometry.computeVertexNormals(),this.hypercubeEdges.forEach(([e,t],n)=>{Y(this.dummy,u[e],u[t]);let r=(e^t)===8;this.dummy.scale.x=r?.78:1,this.dummy.scale.z=r?.78:1,this.dummy.updateMatrix(),this.tesseractEdges.setMatrixAt(n,this.dummy.matrix)}),this.hypercubeVertices.forEach((e,t)=>{this.dummy.position.copy(u[t]),this.dummy.scale.setScalar(e[3]>0?1:.86),this.dummy.updateMatrix(),this.tesseractNodes.setMatrixAt(t,this.dummy.matrix)}),this.temporalEchoes.forEach((e,t)=>{let n=t===0?.34:.72,i=g.clamp(a-n*.22,-1,1),o=i*Math.PI*1.6,s=.1+Math.sin(i*Math.PI*.52)*.035,c=.08+Math.sin(i*Math.PI*.43+1.1)*.03,l=.06+Math.sin(i*Math.PI*.38+2)*.025,u=new f(-n*.68,n*(t===0?.18:-.12),-n*.44),d=this.hypercubeVertices.map(e=>tn(J(e,o,s,c,l,r),2.92).add(u));this.hypercubeEdges.forEach(([t,n],r)=>{Y(this.dummy,d[t],d[n]),this.dummy.scale.x=.68,this.dummy.scale.z=.68,this.dummy.updateMatrix(),e.setMatrixAt(r,this.dummy.matrix)}),e.instanceMatrix.needsUpdate=!0});let p=g.clamp(t,-1,1),m=4.45*nn(p),h=i.slice&&m>.12,_=G(p).map(e=>tn(J(e,o,s,c,l,r),2.92));this.cubeEdges.forEach(([e,t],n)=>{Y(this.dummy,_[e],_[t]),this.dummy.scale.x=1.18,this.dummy.scale.z=1.18,this.dummy.updateMatrix(),this.sliceEdges.setMatrixAt(n,this.dummy.matrix)}),_.forEach((e,t)=>{this.dummy.position.copy(e),this.dummy.scale.setScalar(.88),this.dummy.updateMatrix(),this.sliceNodes.setMatrixAt(t,this.dummy.matrix)}),this.sliceEdges.visible=h,this.sliceNodes.visible=h,this.sliceEdges.instanceMatrix.needsUpdate=!0,this.sliceNodes.instanceMatrix.needsUpdate=!0,this.hypersphere.visible=m>.035,this.hypersphere.scale.setScalar(Math.max(.001,m)),this.hypersphereAura.visible=this.hypersphere.visible,this.hypersphereAura.scale.setScalar(Math.max(.001,m*1.055)),this.hypersphere.updateMatrixWorld(),this.hypersphere.visible&&(this.camera.getWorldPosition(this.cameraWorldPosition),this.hypersphere.worldToLocal(this.cameraWorldPosition),this.hypersphereUniforms.uCameraLocal.value.copy(this.cameraWorldPosition)),this.hypersphereUniforms.uTime.value=e,this.hypersphereUniforms.uSlice.value=p,this.hypersphereUniforms.uEventTime.value=a,this.auraUniforms.uTime.value=e,this.auraUniforms.uEventTime.value=a,this.nebulaUniforms.uTime.value=e,this.nebulaUniforms.uEventTime.value=a,this.beamUniforms.forEach(t=>{t.uTime.value=e,t.uEventTime.value=a});let v=this.temporalTrack.userData.temporalCurve;this.temporalCursor.position.copy(v.getPoint((a+1)*.5)),this.temporalCursorHalo.position.copy(this.temporalCursor.position),this.temporalCursorHalo.rotation.z=a*.32,this.orbitRings.rotation.z=.035+Math.sin(o*.09)*.012,this.hypersphere.rotation.y=o*.018,this.hypersphere.rotation.x=Math.sin(o*.09)*.025,this.hypersphereAura.rotation.copy(this.hypersphere.rotation),this.terminal.rotation.z=Math.sin(o*.14)*.035,this.starfield.rotation.y=e*45e-5,this.dust.rotation.y=e*.009,this.tesseractEdges.instanceMatrix.needsUpdate=!0,this.tesseractNodes.instanceMatrix.needsUpdate=!0}startCameraTransition(e,t,n){let r=this.camera.getWorldDirection(new f),i=t.clone().sub(e).normalize();this.cameraTransition={fromPosition:this.camera.position.clone(),toPosition:e,fromDirection:r,toDirection:i,startTime:null,duration:n},this.controls.enabled=!1}cancelCameraTransition(){this.cameraTransition=null,this.controls.enabled=!1}updateCameraTransition(e){let t=this.cameraTransition;if(!t)return;t.startTime===null&&(t.startTime=e);let n=g.clamp((e-t.startTime)/t.duration,0,1),r=n*n*(3-2*n);this.camera.position.lerpVectors(t.fromPosition,t.toPosition,r);let i=t.fromDirection.clone().lerp(t.toDirection,r).normalize();this.camera.lookAt(this.camera.position.clone().add(i)),this.camera.updateMatrixWorld(!0),n>=1&&(this.cameraTransition=null,this.controls.enabled=!0)}enterVolume(e){let t=4.45*nn(g.clamp(e,-1,1));if(t<.22)return!1;let n=new f(.12,-.05,t*.26),r=new f(0,0,-t*.85);return this.startCameraTransition(n,r,3.2),!0}resetView(){this.startCameraTransition(new f(0,.08,15.8),new f(0,0,0),2.4)}resize(e){this.camera.aspect=e,this.camera.updateProjectionMatrix()}dispose(){this.controls.dispose(),this.nebula.geometry.dispose(),this.nebula.material.dispose(),this.edgeGeometry.dispose(),this.nodeGeometry.dispose(),this.edgeMaterial.dispose(),this.nodeMaterial.dispose(),this.temporalEchoes.forEach(e=>e.dispose()),this.temporalEchoMaterials.forEach(e=>e.dispose()),this.volumetricBeams.forEach(e=>{e.material.dispose(),this.scene.remove(e)}),this.beamGeometry.dispose(),this.tesseractEdges.dispose(),this.tesseractNodes.dispose(),this.coordinateAxes.forEach(e=>{this.scene.remove(e),e.line.geometry.dispose(),e.line.material.dispose(),e.cone.geometry.dispose(),e.cone.material.dispose()}),this.sliceEdges.dispose(),this.sliceNodes.dispose(),this.sliceEdgeMaterial.dispose(),this.sliceNodeMaterial.dispose(),this.cellFaceGeometry.dispose(),this.cellFaceMaterial.dispose(),this.hypersphere.geometry.dispose(),this.hypersphere.material.dispose(),this.hypersphereAura.geometry.dispose(),this.hypersphereAura.material.dispose(),this.temporalTrack.traverse(e=>{e instanceof _&&(e.geometry.dispose(),e.material.dispose())}),this.orbitRings.traverse(e=>{e instanceof _&&(e.geometry.dispose(),e.material.dispose())}),this.terminal.traverse(e=>{e instanceof _&&(e.geometry.dispose(),e.material.dispose())}),this.starfield.geometry.dispose(),this.starfield.material.dispose(),this.dust.geometry.dispose(),this.dust.material.dispose()}};function dn(e){let t=tr(e);return 1+Math.sqrt(1-t*t)}function er(e){let t=tr(e),n=1+Math.cbrt(1-t*t)*(Math.cbrt(1+t)+Math.cbrt(1-t)),r=Math.sqrt(3*t*t+n*n),i=Math.max(0,(3-n)*(3+n+2*r));return 3+r-Math.sqrt(i)}function tr(e){if(!Number.isFinite(e))throw RangeError(`Kerr spin must be finite.`);return Math.max(0,Math.min(.998,e))}var nr={cinematic:{width:3840,height:2160,scale:2},balanced:{width:1920,height:1080,scale:1}};function rr(e,t,n,r){let i=Math.max(1,Math.floor(Number.isFinite(e)?e:1)),a=Math.max(1,Math.floor(Number.isFinite(t)?t:1)),o=Math.max(1,Math.floor(Number.isFinite(n)&&n>0?n:1)),s=nr[r],c=Math.min(s.width,o),l=Math.min(s.height,o),u=Math.min(s.scale,c/i,l/a);return{width:Math.max(1,Math.min(c,Math.floor(i*u))),height:Math.max(1,Math.min(l,Math.floor(a*u))),scale:u}}function ir(e,t,n,r=9){if(![e,t,n,r].every(Number.isFinite)||r<0)return e;let i=Math.max(0,Math.min(n,.1)),a=1-Math.exp(-r*i);return e+(t-e)*a}var $=r();function ar(e){if(!e||typeof e!=`object`)return!1;let t=e,n=t.planeRotations,r=t.geometryLayers;return t.version===1&&typeof t.kerrSpin==`number`&&Number.isFinite(t.kerrSpin)&&t.kerrSpin>=0&&t.kerrSpin<=.998&&typeof t.viewInclination==`number`&&Number.isFinite(t.viewInclination)&&t.viewInclination>=5&&t.viewInclination<=85&&typeof t.observerDistance==`number`&&Number.isFinite(t.observerDistance)&&t.observerDistance>=4.25&&t.observerDistance<=62&&typeof t.diskExposure==`number`&&Number.isFinite(t.diskExposure)&&t.diskExposure>=.5&&t.diskExposure<=3.2&&typeof t.highOrderGain==`number`&&Number.isFinite(t.highOrderGain)&&t.highOrderGain>=.5&&t.highOrderGain<=3.5&&typeof t.timeSlice==`number`&&Number.isFinite(t.timeSlice)&&t.timeSlice>=-1&&t.timeSlice<=1&&typeof t.eventTime==`number`&&Number.isFinite(t.eventTime)&&t.eventTime>=-1&&t.eventTime<=1&&!!n&&[`xy`,`xz`,`xw`,`yz`,`yw`,`zw`].every(e=>typeof n[e]==`number`&&Number.isFinite(n[e])&&Math.abs(n[e])<=Math.PI)&&!!r&&[`vertices`,`edges`,`cells`,`slice`,`axes`].every(e=>typeof r[e]==`boolean`)}var or=`neuralverse.visualization-preset.v1`;function sr(){let[e,t]=L.useState(`approach`),[n,r]=L.useState(0),[p,h]=L.useState(0),[v,y]=L.useState(!0),[b,x]=L.useState(!1),[S,C]=L.useState(!1),[w,oe]=L.useState(!1),[E,D]=L.useState(!0),[O,k]=L.useState(!1),[se,ce]=L.useState(!1),[A,j]=L.useState(.94),[M,N]=L.useState(49),[P,de]=L.useState(46),[F,I]=L.useState(1.65),[R,z]=L.useState(1.65),[B,V]=L.useState({...ut}),[H,U]=L.useState({...dt}),[W,en]=L.useState(!1),[G,K]=L.useState(``),q=L.useRef(null),J=L.useRef(e),tn=L.useRef(n),Y=L.useRef(p),X=L.useRef(v),nn=L.useRef(E),Z=L.useRef(O),Q=L.useRef(se),rn=L.useRef(null),an=L.useRef(null),on=L.useRef(null),sn=L.useRef(null),cn=L.useRef(null),ln=L.useRef(null),tr=L.useRef(null),nr=L.useRef(null),sr=L.useRef(A),cr=L.useRef(M),lr=L.useRef(F),ur=L.useRef(R),dr=L.useRef(B),ei=L.useRef(H);J.current=e,tn.current=n,Y.current=p,X.current=v,nn.current=E,Z.current=O,Q.current=se,sr.current=A,cr.current=M,lr.current=F,ur.current=R,dr.current=B,ei.current=H;let ti=L.useCallback(()=>{J.current=`tesseract`,t(`tesseract`),h(0),Y.current=0,y(!0),X.current=!0,k(!1),Z.current=!1,ce(!1),Q.current=!1},[]),ni=L.useCallback(()=>{J.current=`approach`,t(`approach`),k(!1),Z.current=!1,ce(!1),Q.current=!1,y(!1),X.current=!1},[]),ri=L.useCallback(()=>{J.current=`approach`,t(`approach`),r(0),h(0),Y.current=0,y(!0),X.current=!0,x(!1),k(!1),Z.current=!1,ce(!1),Q.current=!1,sn.current?.()},[]),ii=L.useCallback(()=>{k(!1),Z.current=!1,cn.current?.()},[]),ai=L.useCallback(()=>{Q.current&&(Z.current?(k(!1),Z.current=!1,cn.current?.()):(ln.current?.(tn.current)??!1)&&(k(!0),Z.current=!0))},[]),oi=L.useCallback(()=>{let e=!nn.current;nn.current=e,D(e),rn.current?.()},[]),si=L.useCallback(()=>{let e={version:1,kerrSpin:A,viewInclination:M,observerDistance:P,diskExposure:F,highOrderGain:R,timeSlice:n,eventTime:p,planeRotations:B,geometryLayers:H};try{window.localStorage.setItem(or,JSON.stringify(e)),K(`PRESET SAVED ON THIS DEVICE`)}catch{K(`PRESET STORAGE IS UNAVAILABLE`)}},[A,M,P,F,R,n,p,B,H]),ci=L.useCallback(()=>{try{let e=window.localStorage.getItem(or);if(!e){K(`NO SAVED PRESET FOUND`);return}let t=JSON.parse(e);if(!ar(t)){K(`SAVED PRESET IS INVALID`);return}j(t.kerrSpin),N(t.viewInclination),de(t.observerDistance),nr.current?.(t.observerDistance),I(t.diskExposure),z(t.highOrderGain),r(t.timeSlice),h(t.eventTime),Y.current=t.eventTime,y(!1),X.current=!1,V({...t.planeRotations}),U({...t.geometryLayers}),K(`PRESET RESTORED`)}catch{K(`PRESET COULD NOT BE READ`)}},[]),li=L.useCallback(async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{}},[]);return L.useEffect(()=>{let e=q.current;if(!e)return;let t;try{t=new tt({antialias:!0,alpha:!1,powerPreference:`high-performance`,depth:!0,stencil:!1,preserveDrawingBuffer:!1})}catch(e){console.error(`NEURALVERSE could not create a WebGL 2 renderer.`,e),C(!0);return}if(!t.capabilities.isWebGL2){t.dispose(),C(!0);return}t.setPixelRatio(1),t.outputColorSpace=ie,t.toneMapping=4,t.toneMappingExposure=1.04,t.setClearColor(66570,1),t.domElement.className=`spacetime-canvas`,t.domElement.style.width=`100%`,t.domElement.style.height=`100%`,e.appendChild(t.domElement);let n=new lt(64),r=new te(n.getTextureData(),n.size,n.size,re,et);r.colorSpace=``,r.wrapS=u,r.wrapT=u,r.minFilter=d,r.magFilter=d,r.generateMipmaps=!1,r.unpackAlignment=1,r.needsUpdate=!0;let i={uResolution:{value:new m(1,1)},uPlasmaTexture:{value:r},uTime:{value:0},uYaw:{value:-.16},uPitch:{value:.72},uDistance:{value:46},uSpin:{value:sr.current},uDiskExposure:{value:lr.current},uHighOrderGain:{value:ur.current},uFade:{value:0},uRayStepLimit:{value:8192}},a=new le,o=new T(-1,1,1,-1,.1,4);o.position.z=1;let s=new ue(2,2),c=new ne({glslVersion:ee,uniforms:i,vertexShader:st,fragmentShader:ct,depthTest:!1,depthWrite:!1}),l=new _(s,c);l.frustumCulled=!1,a.add(l);let p;try{p=new un(t.domElement),cn.current=()=>{U=!1,H=null,ce(!0),Q.current=!0,p.resetView()},ln.current=e=>p.enterVolume(e)}catch(n){console.error(`NEURALVERSE could not construct the four-dimensional environment.`,n),C(!0),s.dispose(),c.dispose(),r.dispose(),t.dispose(),e.removeChild(t.domElement);return}let v=new rt(a,o),y=new nt(t);y.addPass(v);let b=new ot(new m(1,1),.22,.28,.92);y.addPass(b);let S=new at({uniforms:{tDiffuse:{value:null},uOpacity:{value:0}},vertexShader:`varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,fragmentShader:`uniform sampler2D tDiffuse;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  vec4 sceneColor = texture2D(tDiffuse, vUv);
  vec3 spaceBlack = vec3(0.0008, 0.002, 0.006);
  float fade = clamp(uOpacity, 0.0, 1.0);
  fade = fade * fade * (3.0 - 2.0 * fade);
  vec2 centered = vUv * 2.0 - 1.0;
  float edgeShade = smoothstep(0.45, 1.48, dot(centered, centered)) * 0.10;
  vec3 cinematic = sceneColor.rgb * (1.0 - edgeShade);
  gl_FragColor = vec4(mix(cinematic, spaceBlack, fade), sceneColor.a);
}`});y.addPass(S);let w=new at({uniforms:{tDiffuse:{value:null},uStrength:{value:0}},vertexShader:`varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,fragmentShader:`uniform sampler2D tDiffuse;
uniform float uStrength;
varying vec2 vUv;
float grainHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main() {
  float strength = clamp(uStrength, 0.0, 1.0);
  vec2 centered = vUv - 0.5;
  float radial = dot(centered, centered);
  vec2 fringe = centered * (0.0010 + radial * 0.0032) * strength;
  vec3 color;
  color.r = texture2D(tDiffuse, vUv + fringe).r;
  color.g = texture2D(tDiffuse, vUv).g;
  color.b = texture2D(tDiffuse, vUv - fringe).b;

  // Restrained highlight separation and filmic vignette, only on the 4D scene.
  vec3 shadows = vec3(0.004, 0.012, 0.023);
  vec3 highlights = vec3(0.016, 0.012, 0.004);
  float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color += shadows * (1.0 - smoothstep(0.0, 0.55, luminance)) * strength;
  color += highlights * smoothstep(0.72, 1.65, luminance) * strength;
  float vignette = 1.0 - smoothstep(0.16, 0.78, radial);
  color *= 1.0 - (1.0 - vignette) * 0.18 * strength;
  float grain = grainHash(gl_FragCoord.xy) - 0.5;
  color += grain * 0.006 * strength;
  gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
}`});y.addPass(w),y.addPass(new it);let E=-.16,D=Math.PI/2-cr.current*Math.PI/180,O=E,se=D,A=46,j=A,M=performance.now(),P=!0,F=null,I=null,L=0,R=!1,z=new ae,B=!1,V=`approach`,ut=0,dt=1,H=null,U=!1,W=(e,t=!1)=>{A=Math.max(4.25,Math.min(62,e)),t&&de(A),an.current&&(an.current.textContent=A.toFixed(1)+` M`);let n=A<7.5;n!==B&&(B=n,x(n))},en=()=>{M=performance.now(),P=!0,E=-.16,D=Math.PI/2-cr.current*Math.PI/180,W(46,!0),B=!1,x(!1)};sn.current=en,nr.current=e=>{P=!1,W(e,!0)},tr.current=e=>{P=!1,e===`face-on`?(E=-.18,D=1.48,W(24,!0)):e===`edge-on`?(E=-.08,D=.08,W(25,!0)):(E=-.16,D=Math.PI/2-49*Math.PI/180,W(27,!0));let t=g.clamp(90-D*180/Math.PI,5,85);cr.current=t,N(Math.round(t))},W(A);let G=t.getContext(),K=Number(G.getParameter(G.MAX_RENDERBUFFER_SIZE)),dn=G.getParameter(G.MAX_VIEWPORT_DIMS),er=Math.min(t.capabilities.maxTextureSize,K,Number(dn[0]),Number(dn[1])),$=()=>{let n=Math.max(1,e.clientWidth),r=Math.max(1,e.clientHeight),a=nn.current,o=rr(n,r,er,a?`cinematic`:`balanced`);t.setSize(o.width,o.height,!1),y.setSize(o.width,o.height),i.uResolution.value.set(o.width,o.height),on.current&&(on.current.textContent=`${o.width.toLocaleString()} × ${o.height.toLocaleString()}`),p.resize(n/r)};rn.current=$;let ar=e=>{J.current===`approach`&&(P=!1,I={x:e.clientX,y:e.clientY},t.domElement.setPointerCapture?.(e.pointerId))},or=e=>{if(!I||J.current!==`approach`)return;let t=e.clientX-I.x,n=e.clientY-I.y;E-=t*.0038,D=Math.max(.08,Math.min(1.48,D+n*.0038));let r=g.clamp(90-D*180/Math.PI,5,85);cr.current=r,N(Math.round(r)),I={x:e.clientX,y:e.clientY}},oi=()=>{I=null},si=e=>{if(e.preventDefault(),J.current===`approach`)P=!1,W(A+e.deltaY*.018,!0);else{let t=new f;p.camera.getWorldDirection(t),p.camera.position.addScaledVector(t,-e.deltaY*.012)}},ci=()=>{J.current===`approach`&&en()},li=e=>{if(e.repeat)return;let t=e.target;t instanceof HTMLElement&&(t.isContentEditable||t.closest(`input, button, textarea, select`))||(e.code===`KeyE`&&J.current===`approach`&&A<7.5?(P=!1,ti()):e.code===`Backspace`&&J.current===`tesseract`?(e.preventDefault(),ni()):e.code===`KeyC`&&J.current===`tesseract`?ii():e.code===`KeyV`&&J.current===`tesseract`?ai():e.code===`KeyR`&&ri())};t.domElement.addEventListener(`pointerdown`,ar),t.domElement.addEventListener(`pointermove`,or),t.domElement.addEventListener(`pointerup`,oi),t.domElement.addEventListener(`pointercancel`,oi),t.domElement.addEventListener(`wheel`,si,{passive:!1}),t.domElement.addEventListener(`dblclick`,ci),window.addEventListener(`keydown`,li);let ui=new ResizeObserver($);ui.observe(e),$();let di=()=>{if(R)return;L=requestAnimationFrame(di);let e=Math.min(z.getDelta(),.05),t=z.elapsedTime,s=J.current;if(s===`approach`&&P){let e=Math.min(1,Math.max(0,(performance.now()-M)/10500)),t=1-(1-e)**3;E=-.16+t*.31,D=Math.PI/2-cr.current*Math.PI/180+(1-t)*.09,W(46-t*19),e>=1&&(P=!1,W(27,!0))}if(s!==V&&(V=s,F=t,s===`approach`?(E=-.16,D=Math.PI/2-cr.current*Math.PI/180,W(30,!0),p.cancelCameraTransition(),p.controls.enabled=!1,U=!1,H=null,b.strength=.22,b.radius=.28,b.threshold=.92,w.uniforms.uStrength.value=0,v.scene=a,v.camera=o):(p.cancelCameraTransition(),p.camera.position.set(0,1.35,38),p.camera.lookAt(0,0,0),dt=1,k(!1),Z.current=!1,ce(!1),Q.current=!1,p.controls.enabled=!1,H=t,U=!0,b.strength=.27,b.radius=.24,b.threshold=.88,w.uniforms.uStrength.value=1,v.scene=p.scene,v.camera=p.camera),$()),s===`approach`){if(n.step(e),r.needsUpdate=!0,O=ir(O,E,e,9),!I&&!P){let t=Math.PI/2-cr.current*Math.PI/180;D=ir(D,t,e,5)}se=ir(se,D,e,9),j=ir(j,A,e,7.5),i.uSpin.value=sr.current,i.uDiskExposure.value=lr.current,i.uHighOrderGain.value=ur.current,i.uTime.value=t,i.uYaw.value=O,i.uPitch.value=se,i.uDistance.value=j,i.uFade.value=0,i.uRayStepLimit.value=nn.current?8192:4096}else{if(U&&H!==null){let e=Math.min(1,Math.max(0,(t-H)/4.8)),n=e*e*(3-2*e),r=Math.sin(e*Math.PI);p.camera.position.set(1.05*r,1.35-1.05*n+.22*r,38-22.2*n),p.camera.lookAt(0,0,0),e>=1&&(U=!1,p.controls.enabled=!0,ce(!0),Q.current=!0)}else p.controls.update(e);if(X.current){let n=Y.current+e*.085*dt;n>=1?(n=1,dt=-1):n<=-1&&(n=-1,dt=1),Y.current=n,t-ut>.075&&(ut=t,h(n))}p.update(t,tn.current,Y.current,dr.current,ei.current)}if(F!==null){let e=Math.min(1,Math.max(0,(t-F)/2.25));S.uniforms.uOpacity.value=1-e,e>=1&&(F=null)}else S.uniforms.uOpacity.value=0;try{y.render()}catch(e){console.error(`NEURALVERSE render loop stopped.`,e),cancelAnimationFrame(L),C(!0)}},ea=e=>{e.preventDefault(),R=!0,cancelAnimationFrame(L),oe(!0)},ta=()=>{R=!1,oe(!1),C(!1),$(),L=requestAnimationFrame(di)};return t.domElement.addEventListener(`webglcontextlost`,ea,!1),t.domElement.addEventListener(`webglcontextrestored`,ta,!1),L=requestAnimationFrame(di),()=>{sn.current=null,tr.current=null,nr.current=null,cn.current=null,ln.current=null,rn.current=null,cancelAnimationFrame(L),ui.disconnect(),t.domElement.removeEventListener(`webglcontextlost`,ea,!1),t.domElement.removeEventListener(`webglcontextrestored`,ta,!1),t.domElement.removeEventListener(`pointerdown`,ar),t.domElement.removeEventListener(`pointermove`,or),t.domElement.removeEventListener(`pointerup`,oi),t.domElement.removeEventListener(`pointercancel`,oi),t.domElement.removeEventListener(`wheel`,si),t.domElement.removeEventListener(`dblclick`,ci),window.removeEventListener(`keydown`,li),p.dispose(),s.dispose(),c.dispose(),r.dispose(),y.dispose(),t.dispose(),t.domElement.parentElement===e&&e.removeChild(t.domElement)}},[ti,ni,ri,ii,ai]),$.jsxs(`main`,{className:`spacetime-shell`,children:[$.jsx(`div`,{className:`spacetime-render-host`,ref:q}),S&&$.jsxs(`div`,{className:`spacetime-error`,role:`alert`,children:[$.jsx(`strong`,{children:`THE SPACETIME RENDERER COULD NOT START`}),$.jsx(`span`,{children:`Check that browser hardware acceleration is enabled and that your graphics driver supports WebGL 2. The detailed error is in the browser console.`}),$.jsx(`button`,{className:`spacetime-restart`,onClick:ri,children:`RESTART EXPERIENCE`})]}),w&&$.jsxs(`div`,{className:`spacetime-error`,role:`alert`,children:[$.jsx(`strong`,{children:`GRAPHICS CONTEXT LOST`}),$.jsx(`span`,{children:`The browser or GPU reset WebGL. NEURALVERSE will resume automatically if the browser restores the graphics context.`})]}),$.jsx(`div`,{className:`spacetime-grain`,"aria-hidden":`true`}),$.jsxs(`header`,{className:`spacetime-top`,children:[$.jsxs(`button`,{className:`spacetime-wordmark`,onClick:ri,"aria-label":`Restart NEURALVERSE journey`,children:[$.jsx(o,{size:14}),$.jsx(`span`,{children:`NEURALVERSE`})]}),$.jsx(`div`,{className:`spacetime-location`,children:e===`approach`?`KERR SPACETIME / SPIN a* = ${A.toFixed(3)}`:`FOUR SPATIAL DIMENSIONS / ONE TEMPORAL AXIS`}),$.jsxs(`div`,{className:`spacetime-top-right`,children:[$.jsx(`button`,{className:`spacetime-icon-button spacetime-info-button`,onClick:()=>en(e=>!e),"aria-label":W?`Close scientific notes`:`Open scientific notes`,"aria-expanded":W,title:`Scientific notes and model limitations`,children:$.jsx(s,{size:15})}),$.jsxs(`span`,{className:`spacetime-live`,children:[$.jsx(`i`,{}),e===`approach`?`KERR LENSING LIVE`:`TESSERACT FIELD`]}),$.jsxs(`button`,{className:`spacetime-quality-button ${E?`is-active`:``}`,onClick:oi,"aria-pressed":E,title:e===`approach`?E?`Maximum cinematic Kerr rendering enabled`:`Enable maximum cinematic Kerr rendering`:E?`Maximum spatial rendering enabled`:`Enable maximum spatial rendering`,children:[$.jsx(l,{size:12}),e===`approach`?E?`MAXIMUM 4K · KERR`:`BALANCED KERR`:E?`MAXIMUM 4D`:`BALANCED 4D`]}),$.jsx(`span`,{className:`spacetime-resolution-readout`,ref:on,children:`4K KERR TARGET`}),$.jsx(`button`,{className:`spacetime-icon-button`,onClick:li,"aria-label":`Toggle fullscreen`,children:$.jsx(i,{size:15})})]})]}),$.jsxs(`section`,{className:`spacetime-title`,"aria-label":`Current environment`,children:[$.jsx(`span`,{children:e===`approach`?`A GRAVITATIONAL JOURNEY`:`A NEW SPATIAL DIMENSION`}),$.jsx(`h1`,{children:e===`approach`?$.jsxs($.Fragment,{children:[`THE GRAVITATIONAL`,$.jsx(`br`,{}),$.jsx(`em`,{children:`EDGE OF LIGHT.`})]}):$.jsxs($.Fragment,{children:[`THE SHAPE`,$.jsx(`br`,{}),$.jsx(`em`,{children:`OF FOUR-DIMENSIONAL SPACE.`})]})}),$.jsx(`p`,{children:e===`approach`?`A distant observer. A field of stars. A black hole bending the light of the universe.`:`Explore the fourth spatial coordinate W, then move through event time T. Spatial geometry and temporal evolution remain distinct and interactive.`})]}),e===`approach`&&$.jsxs(`div`,{className:`spacetime-near-field`,children:[$.jsxs(`div`,{className:`spacetime-distance`,children:[$.jsx(`span`,{children:`OBSERVER DISTANCE`}),$.jsx(`strong`,{ref:an,children:`46.0 M`})]}),b&&$.jsxs(`button`,{className:`spacetime-cross`,onClick:ti,children:[`ENTER THE 4D FIELD `,$.jsx(`b`,{children:`↗`})]})]}),e===`approach`&&$.jsxs(`aside`,{className:`spacetime-kerr-panel`,"aria-label":`Kerr black hole controls`,children:[$.jsxs(`div`,{className:`spacetime-panel-heading`,children:[$.jsx(`span`,{children:`KERR PARAMETERS`}),$.jsx(`small`,{children:`G = M = c = 1`})]}),$.jsxs(`label`,{className:`spacetime-range-control`,children:[$.jsxs(`span`,{children:[`BLACK-HOLE SPIN `,$.jsx(`strong`,{children:A.toFixed(3)})]}),$.jsx(`input`,{"aria-label":`Kerr dimensionless spin`,type:`range`,min:`0`,max:`0.998`,step:`0.001`,value:A,onChange:e=>j(Number(e.target.value))})]}),$.jsxs(`label`,{className:`spacetime-range-control`,children:[$.jsxs(`span`,{children:[`VIEW INCLINATION `,$.jsxs(`strong`,{children:[M,`°`]})]}),$.jsx(`input`,{"aria-label":`Observer inclination from black-hole spin axis`,type:`range`,min:`5`,max:`85`,step:`1`,value:M,onChange:e=>N(Number(e.target.value))})]}),$.jsxs(`label`,{className:`spacetime-range-control`,children:[$.jsxs(`span`,{children:[`OBSERVER DISTANCE `,$.jsxs(`strong`,{children:[P.toFixed(1),` M`]})]}),$.jsx(`input`,{"aria-label":`Observer distance in gravitational radii`,type:`range`,min:`4.25`,max:`62`,step:`0.25`,value:P,onChange:e=>{let t=Number(e.target.value);de(t),nr.current?.(t)}})]}),$.jsxs(`label`,{className:`spacetime-range-control`,children:[$.jsxs(`span`,{children:[`DISK RADIANCE `,$.jsxs(`strong`,{children:[F.toFixed(2),`×`]})]}),$.jsx(`input`,{"aria-label":`Accretion disk radiance multiplier`,type:`range`,min:`0.5`,max:`3.2`,step:`0.05`,value:F,onChange:e=>I(Number(e.target.value))})]}),$.jsxs(`label`,{className:`spacetime-range-control`,children:[$.jsxs(`span`,{children:[`HIGH-ORDER IMAGE GAIN `,$.jsxs(`strong`,{children:[R.toFixed(2),`×`]})]}),$.jsx(`input`,{"aria-label":`Higher-order lensed disk image visibility gain`,type:`range`,min:`0.5`,max:`3.5`,step:`0.05`,value:R,onChange:e=>z(Number(e.target.value))})]}),$.jsxs(`div`,{className:`spacetime-kerr-readouts`,children:[$.jsxs(`div`,{children:[$.jsx(`span`,{children:`OUTER HORIZON r+`}),$.jsxs(`strong`,{children:[dn(A).toFixed(3),` M`]})]}),$.jsxs(`div`,{children:[$.jsx(`span`,{children:`PROGRADE ISCO`}),$.jsxs(`strong`,{children:[er(A).toFixed(3),` M`]})]})]}),$.jsxs(`div`,{className:`spacetime-preset-row`,"aria-label":`Kerr camera presets`,children:[$.jsx(`button`,{onClick:()=>tr.current?.(`face-on`),children:`FACE-ON`}),$.jsx(`button`,{onClick:()=>tr.current?.(`cinematic`),children:`CINEMATIC`}),$.jsx(`button`,{onClick:()=>tr.current?.(`edge-on`),children:`EDGE-ON`})]}),$.jsxs(`div`,{className:`spacetime-preset-row`,children:[$.jsx(`button`,{onClick:si,children:`SAVE PRESET`}),$.jsx(`button`,{onClick:ci,children:`RESTORE PRESET`}),$.jsx(`button`,{onClick:()=>{j(.94),N(49),I(1.65),z(1.65),tr.current?.(`cinematic`),K(`KERR DEFAULTS RESTORED`)},children:`RESET KERR`})]})]}),e===`tesseract`&&$.jsxs(`div`,{className:`spacetime-time-control spacetime-coordinate-panel`,children:[$.jsxs(`section`,{className:`spacetime-coordinate-block`,children:[$.jsxs(`div`,{children:[$.jsx(`span`,{children:`SPACE / W-COORDINATE`}),$.jsxs(`strong`,{children:[n>=0?`+`:``,n.toFixed(2)]})]}),$.jsx(`input`,{"aria-label":`Fourth spatial coordinate W`,type:`range`,min:`-1`,max:`1`,step:`0.01`,value:n,onChange:e=>r(Number(e.target.value))}),$.jsx(`small`,{children:`HYPERSPHERE CROSS-SECTION · r = √(1 − w²)`})]}),$.jsx(`div`,{className:`spacetime-coordinate-divider`}),$.jsxs(`section`,{className:`spacetime-coordinate-block`,children:[$.jsxs(`div`,{children:[$.jsx(`span`,{children:`TIME / EVENT POSITION`}),$.jsxs(`strong`,{children:[p<0?`PAST `:p>0?`FUTURE +`:`NOW `,Math.abs(p).toFixed(2)]})]}),$.jsx(`input`,{"aria-label":`Temporal event coordinate`,type:`range`,min:`-1`,max:`1`,step:`0.001`,value:p,onChange:e=>{let t=Number(e.target.value);Y.current=t,h(t),y(!1),X.current=!1}}),$.jsxs(`div`,{className:`spacetime-time-labels`,children:[$.jsx(`span`,{children:`PAST`}),$.jsx(`span`,{children:`PRESENT`}),$.jsx(`span`,{children:`FUTURE`})]}),$.jsxs(`button`,{className:`spacetime-time-play`,onClick:()=>y(e=>!e),"aria-label":v?`Pause time evolution`:`Play time evolution`,children:[v?$.jsx(a,{size:12}):$.jsx(c,{size:12}),v?`PAUSE TIME`:`PLAY TIME`]})]})]}),e===`tesseract`&&$.jsx(`aside`,{className:`spacetime-geometry-panel`,children:$.jsxs(`details`,{children:[$.jsx(`summary`,{children:`4D ROTATION / CONSTRUCTION`}),$.jsxs(`div`,{className:`spacetime-geometry-content`,children:[$.jsx(`div`,{className:`spacetime-geometry-section-label`,children:`INDEPENDENT PLANE ROTATIONS`}),[[`xy`,`XY`],[`xz`,`XZ`],[`xw`,`XW`],[`yz`,`YZ`],[`yw`,`YW`],[`zw`,`ZW`]].map(([e,t])=>$.jsxs(`label`,{className:`spacetime-plane-control`,children:[$.jsxs(`span`,{children:[t,` `,$.jsxs(`strong`,{children:[Math.round(B[e]*180/Math.PI),`°`]})]}),$.jsx(`input`,{"aria-label":`4D ${t} plane rotation offset`,type:`range`,min:`-180`,max:`180`,step:`1`,value:Math.round(B[e]*180/Math.PI),onChange:t=>{let n=Number(t.target.value)*Math.PI/180;V(t=>({...t,[e]:n}))}})]},e)),$.jsx(`div`,{className:`spacetime-geometry-section-label`,children:`GEOMETRY LAYERS`}),$.jsxs(`div`,{className:`spacetime-layer-grid`,children:[$.jsxs(`label`,{children:[$.jsx(`input`,{type:`checkbox`,checked:H.vertices,onChange:e=>U(t=>({...t,vertices:e.target.checked}))}),` VERTICES`]}),$.jsxs(`label`,{children:[$.jsx(`input`,{type:`checkbox`,checked:H.edges,onChange:e=>U(t=>({...t,edges:e.target.checked}))}),` EDGES`]}),$.jsxs(`label`,{children:[$.jsx(`input`,{type:`checkbox`,checked:H.cells,onChange:e=>U(t=>({...t,cells:e.target.checked}))}),` 2-FACES`]}),$.jsxs(`label`,{children:[$.jsx(`input`,{type:`checkbox`,checked:H.slice,onChange:e=>U(t=>({...t,slice:e.target.checked}))}),` W-SLICE CUBE`]}),$.jsxs(`label`,{children:[$.jsx(`input`,{type:`checkbox`,checked:H.axes,onChange:e=>U(t=>({...t,axes:e.target.checked}))}),` X/Y/Z/W AXES`]})]}),H.axes&&$.jsxs(`div`,{className:`spacetime-axis-legend`,"aria-label":`Coordinate axis colors`,children:[$.jsxs(`span`,{children:[$.jsx(`i`,{className:`axis-x`}),` X`]}),$.jsxs(`span`,{children:[$.jsx(`i`,{className:`axis-y`}),` Y`]}),$.jsxs(`span`,{children:[$.jsx(`i`,{className:`axis-z`}),` Z`]}),$.jsxs(`span`,{children:[$.jsx(`i`,{className:`axis-w`}),` W`]})]}),$.jsxs(`div`,{className:`spacetime-preset-row spacetime-four-d-presets`,children:[$.jsx(`button`,{onClick:()=>V({...ut}),children:`PURE HYPERCUBE`}),$.jsx(`button`,{onClick:()=>V({xy:.65,xz:0,xw:.82,yz:0,yw:0,zw:-.45}),children:`DUAL ROTATION`}),$.jsx(`button`,{onClick:()=>V({xy:0,xz:-.62,xw:.92,yz:.45,yw:-.72,zw:.58}),children:`SPACETIME TWIST`})]}),$.jsxs(`div`,{className:`spacetime-preset-row`,children:[$.jsx(`button`,{onClick:si,children:`SAVE PRESET`}),$.jsx(`button`,{onClick:ci,children:`RESTORE PRESET`})]}),$.jsx(`button`,{className:`spacetime-geometry-reset`,onClick:()=>{V({...ut}),U({...dt}),r(0),h(0),Y.current=0,y(!0),X.current=!0,K(`4D DEFAULTS RESTORED`)},children:`RESET 4D GEOMETRY`}),G&&$.jsx(`div`,{className:`spacetime-preset-message`,role:`status`,children:G})]})]})}),W&&$.jsxs(`aside`,{className:`spacetime-science-panel`,role:`dialog`,"aria-label":`Scientific notes and model limitations`,children:[$.jsxs(`div`,{className:`spacetime-science-heading`,children:[$.jsx(`span`,{children:`NEURALVERSE / MODEL NOTES`}),$.jsx(`button`,{onClick:()=>en(!1),"aria-label":`Close scientific notes`,children:`×`})]}),e===`approach`?$.jsxs($.Fragment,{children:[$.jsx(`h2`,{children:`KERR BLACK-HOLE LENSING`}),$.jsx(`p`,{children:`Each screen pixel traces a backward light ray through a rotating Kerr spacetime. The ray solver uses the conserved Carter quantities and follows repeated crossings of the equatorial emission disk.`}),$.jsxs(`div`,{className:`spacetime-science-facts`,children:[$.jsxs(`div`,{children:[$.jsx(`span`,{children:`SPIN`}),$.jsxs(`strong`,{children:[`a* = `,A.toFixed(3)]})]}),$.jsxs(`div`,{children:[$.jsx(`span`,{children:`HORIZON`}),$.jsxs(`strong`,{children:[dn(A).toFixed(3),` M`]})]}),$.jsxs(`div`,{children:[$.jsx(`span`,{children:`PROGRADE ISCO`}),$.jsxs(`strong`,{children:[er(A).toFixed(3),` M`]})]}),$.jsxs(`div`,{children:[$.jsx(`span`,{children:`OBSERVER INCLINATION`}),$.jsxs(`strong`,{children:[M,`°`]})]})]}),$.jsx(`p`,{className:`spacetime-science-caveat`,children:`The disk is driven by a reduced 2D Newtonian resistive-MHD patch model. This is not a global 3D GRMHD simulation or a full polarized relativistic radiative-transfer pipeline. DISK RADIANCE and HIGH-ORDER IMAGE GAIN change display weighting, not the underlying spacetime or photon paths.`})]}):$.jsxs($.Fragment,{children:[$.jsx(`h2`,{children:`FOUR-DIMENSIONAL GEOMETRY`}),$.jsx(`p`,{children:`The tesseract has 16 vertices, 32 edges, 24 square faces and 8 cubic cells. Its coordinates are rotated in six independent planes and projected from four dimensions into the three-dimensional WebGL scene.`}),$.jsxs(`div`,{className:`spacetime-science-facts`,children:[$.jsxs(`div`,{children:[$.jsx(`span`,{children:`SPATIAL COORDINATE`}),$.jsxs(`strong`,{children:[`W = `,n.toFixed(2)]})]}),$.jsxs(`div`,{children:[$.jsx(`span`,{children:`EVENT PARAMETER`}),$.jsxs(`strong`,{children:[`T = `,p.toFixed(2)]})]}),$.jsxs(`div`,{children:[$.jsx(`span`,{children:`ROTATION PLANES`}),$.jsx(`strong`,{children:`6 INDEPENDENT`})]}),$.jsxs(`div`,{children:[$.jsx(`span`,{children:`W-SLICE RADIUS`}),$.jsx(`strong`,{children:Math.sqrt(Math.max(0,1-n*n)).toFixed(3)})]})]}),$.jsx(`p`,{className:`spacetime-science-caveat`,children:`W is a fourth spatial coordinate in the mathematical model; the display shows a projection and a fixed-W cross-section, not a literal fourth spatial direction. T is the visualization's event-state parameter.`})]})]}),$.jsxs(`footer`,{className:`spacetime-footer`,children:[$.jsx(`div`,{className:`spacetime-navigation`,children:e===`approach`?$.jsxs($.Fragment,{children:[$.jsxs(`span`,{children:[`DRAG `,$.jsx(`b`,{children:`ORBIT`})]}),$.jsx(`i`,{}),$.jsxs(`span`,{children:[`SCROLL `,$.jsx(`b`,{children:`APPROACH`})]}),$.jsx(`i`,{}),$.jsxs(`span`,{children:[b?`E`:`—`,` `,$.jsx(`b`,{children:b?`ENTER 4D FIELD`:`APPROACH THE BLACK HOLE`})]})]}):$.jsxs($.Fragment,{children:[$.jsxs(`span`,{children:[`W A S D `,$.jsx(`b`,{children:`MOVE`})]}),$.jsx(`i`,{}),$.jsxs(`span`,{children:[`DRAG `,$.jsx(`b`,{children:`LOOK`})]}),$.jsx(`i`,{}),$.jsxs(`span`,{children:[`SCROLL `,$.jsx(`b`,{children:`FLY`})]}),$.jsx(`i`,{}),$.jsxs(`span`,{children:[`V `,$.jsx(`b`,{children:O?`EXIT VOLUME`:`ENTER VOLUME`})]}),$.jsx(`i`,{}),$.jsxs(`span`,{children:[`C `,$.jsx(`b`,{children:`CENTER VIEW`})]}),$.jsx(`i`,{}),$.jsx(`button`,{className:`spacetime-volume-button`,onClick:ai,disabled:!se||!O&&Math.abs(n)>=.999,"aria-pressed":O,title:`Move into or out of the visible 3D hypersphere cross-section`,children:O?`EXIT VOLUME`:`ENTER VOLUME`}),$.jsx(`button`,{onClick:ii,children:`CENTER VIEW`}),$.jsx(`button`,{onClick:ni,children:`RETURN TO BLACK HOLE`})]})}),$.jsx(`span`,{className:`spacetime-footer-note`,children:`REAL-TIME WEBGL / ORIGINAL SPACETIME VISUALIZATION`})]})]})}R.createRoot(document.getElementById(`root`)).render($.jsx(L.StrictMode,{children:$.jsx(function(){return $.jsx(sr,{})},{})}));