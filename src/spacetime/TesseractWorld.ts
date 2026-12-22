import * as THREE from 'three';
import { FlyControls } from 'three/addons/controls/FlyControls.js';

type Edge = [number, number];

const COORDINATE_BASIS_4D: readonly (readonly number[])[] = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
  [0, 0, 0, 1],
];

export interface PlaneRotationOffsets {
  xy: number;
  xz: number;
  xw: number;
  yz: number;
  yw: number;
  zw: number;
}

export const DEFAULT_PLANE_ROTATION_OFFSETS: PlaneRotationOffsets = {
  xy: 0, xz: 0, xw: 0, yz: 0, yw: 0, zw: 0,
};

export interface TesseractDisplayOptions {
  vertices: boolean;
  edges: boolean;
  cells: boolean;
  slice: boolean;
  axes: boolean;
}

export const DEFAULT_TESSERACT_DISPLAY_OPTIONS: TesseractDisplayOptions = {
  vertices: true, edges: true, cells: false, slice: true, axes: false,
};

const bit = (value: number, axis: number) => (value >> axis) & 1;
const sign = (value: number, axis: number) => (bit(value, axis) ? 1 : -1);

export function makeHypercubeVertices(): number[][] {
  return Array.from({ length: 16 }, (_, index) => [
    sign(index, 0),
    sign(index, 1),
    sign(index, 2),
    sign(index, 3),
  ]);
}

export function makeHypercubeEdges(): Edge[] {
  const edges: Edge[] = [];
  for (let a = 0; a < 16; a += 1) {
    for (let b = a + 1; b < 16; b += 1) {
      const difference = a ^ b;
      if ((difference & (difference - 1)) === 0) edges.push([a, b]);
    }
  }
  return edges;
}

export function makeCubeVertices(w: number): number[][] {
  return Array.from({ length: 8 }, (_, index) => [
    sign(index, 0),
    sign(index, 1),
    sign(index, 2),
    w,
  ]);
}

export function makeCubeEdges(): Edge[] {
  const edges: Edge[] = [];
  for (let a = 0; a < 8; a += 1) {
    for (let b = a + 1; b < 8; b += 1) {
      const difference = a ^ b;
      if ((difference & (difference - 1)) === 0) edges.push([a, b]);
    }
  }
  return edges;
}

function rotatePlane(point: number[], a: number, b: number, angle: number): number[] {
  const output = [...point];
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const first = point[a];
  const second = point[b];
  output[a] = cosine * first - sine * second;
  output[b] = sine * first + cosine * second;
  return output;
}

export function rotate4D(
  point: readonly number[],
  time: number,
  xwPhase: number,
  ywPhase: number,
  zwPhase: number,
  offsets: PlaneRotationOffsets = DEFAULT_PLANE_ROTATION_OFFSETS,
): number[] {
  let output = [...point];
  // A general 4D rotation can be assembled from six independent coordinate
  // planes: XY, XZ, XW, YZ, YW and ZW.
  output = rotatePlane(output, 0, 1, time * 0.045 + offsets.xy);
  output = rotatePlane(output, 0, 2, time * 0.031 + zwPhase * 0.22 + offsets.xz);
  output = rotatePlane(output, 0, 3, time * 0.086 + xwPhase * 0.55 + offsets.xw);
  output = rotatePlane(output, 1, 2, time * 0.053 + ywPhase * 0.24 + offsets.yz);
  output = rotatePlane(output, 1, 3, time * 0.067 + ywPhase * 0.42 + offsets.yw);
  output = rotatePlane(output, 2, 3, time * 0.059 + zwPhase * 0.36 + offsets.zw);
  return output;
}

export function project4D(point: number[], scale: number): THREE.Vector3 {
  const eyeW = 5.2;
  const denominator = Math.max(1.15, eyeW - point[3]);
  const perspective = eyeW / denominator;
  return new THREE.Vector3(
    point[0] * perspective * scale,
    point[1] * perspective * scale,
    point[2] * perspective * scale,
  );
}

function setCylinderBetween(
  dummy: THREE.Object3D,
  start: THREE.Vector3,
  end: THREE.Vector3,
) {
  const direction = end.clone().sub(start);
  const length = Math.max(0.001, direction.length());
  dummy.position.copy(start).add(end).multiplyScalar(0.5);
  dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  dummy.scale.set(1, length, 1);
  dummy.updateMatrix();
}

function cellVertexIndices(fixedAxis: number, fixedSign: number): number[] {
  const varyingAxes = [0, 1, 2, 3].filter((axis) => axis !== fixedAxis);
  return Array.from({ length: 8 }, (_, localIndex) => {
    const coordinate = [0, 0, 0, 0];
    coordinate[fixedAxis] = fixedSign;
    varyingAxes.forEach((axis, localAxis) => {
      coordinate[axis] = bit(localIndex, localAxis) ? 1 : -1;
    });
    return coordinate.reduce((index, value, axis) => index | (value > 0 ? 1 << axis : 0), 0);
  });
}

export function makeHypercubeCells(): number[][] {
  return Array.from({ length: 8 }, (_, index) => {
    const fixedAxis = Math.floor(index / 2);
    const fixedSign = index % 2 === 0 ? -1 : 1;
    return cellVertexIndices(fixedAxis, fixedSign);
  });
}

/** Return the 24 square 2-faces of a tesseract as ordered vertex-index quads. */
export function makeHypercubeFaces(): number[][] {
  const faces: number[][] = [];
  const corners: Array<[number, number]> = [
    [-1, -1], [1, -1], [1, 1], [-1, 1],
  ];
  const indexFromCoordinate = (coordinate: number[]) =>
    coordinate.reduce((index, value, axis) => index | (value > 0 ? 1 << axis : 0), 0);

  for (let fixedA = 0; fixedA < 4; fixedA += 1) {
    for (let fixedB = fixedA + 1; fixedB < 4; fixedB += 1) {
      const varyingAxes = [0, 1, 2, 3].filter((axis) => axis !== fixedA && axis !== fixedB);
      for (const signA of [-1, 1]) {
        for (const signB of [-1, 1]) {
          faces.push(corners.map(([first, second]) => {
            const coordinate = [0, 0, 0, 0];
            coordinate[fixedA] = signA;
            coordinate[fixedB] = signB;
            coordinate[varyingAxes[0]] = first;
            coordinate[varyingAxes[1]] = second;
            return indexFromCoordinate(coordinate);
          }));
        }
      }
    }
  }
  return faces;
}

export function hypersphereSliceRadius(normalizedW: number): number {
  const w = THREE.MathUtils.clamp(normalizedW, -1, 1);
  return Math.sqrt(Math.max(0, 1 - w * w));
}

const sphereVertexShader = `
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
`;

const sphereFragmentShader = `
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
`;


const auraVertexShader = `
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
`;

const auraFragmentShader = `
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
`;

const nebulaVertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const nebulaFragmentShader = `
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
`;

const beamVertexShader = `
varying vec2 vUv;
varying vec3 vLocalPosition;
void main() {
  vUv = uv;
  vLocalPosition = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const beamFragmentShader = `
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
`;

export class TesseractWorld {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 260);
  readonly controls: FlyControls;

  private readonly hypercubeVertices = makeHypercubeVertices();
  private readonly hypercubeEdges = makeHypercubeEdges();
  private readonly cubeVertices = makeCubeVertices(0);
  private readonly cubeEdges = makeCubeEdges();
  private readonly hypercubeFaces = makeHypercubeFaces();
  private readonly dummy = new THREE.Object3D();
  private readonly edgeGeometry = new THREE.CylinderGeometry(0.017, 0.017, 1, 16, 1, false);
  private readonly nodeGeometry = new THREE.SphereGeometry(0.060, 24, 18);
  private readonly edgeMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.58,
    roughness: 0.24,
    emissive: 0x1a4657,
    emissiveIntensity: 1.72,
    toneMapped: false,
  });
  private readonly nodeMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.36,
    roughness: 0.19,
    emissive: 0x315b68,
    emissiveIntensity: 1.88,
    toneMapped: false,
  });
  private readonly tesseractEdges: THREE.InstancedMesh;
  private readonly tesseractNodes: THREE.InstancedMesh;
  private readonly sliceEdges: THREE.InstancedMesh;
  private readonly sliceNodes: THREE.InstancedMesh;
  private readonly sliceEdgeMaterial: THREE.MeshBasicMaterial;
  private readonly sliceNodeMaterial: THREE.MeshBasicMaterial;
  private readonly cellFaceGeometry: THREE.BufferGeometry;
  private readonly cellFaceMaterial: THREE.MeshBasicMaterial;
  private readonly cellFaces: THREE.Mesh;
  private readonly coordinateAxes: THREE.ArrowHelper[];
  private readonly hypersphere: THREE.Mesh;
  private readonly hypersphereAura: THREE.Mesh;
  private readonly auraUniforms: { uTime: { value: number }; uEventTime: { value: number } };
  private readonly hypersphereUniforms: { uTime: { value: number }; uSlice: { value: number }; uEventTime: { value: number }; uCameraLocal: { value: THREE.Vector3 } };
  private readonly orbitRings: THREE.Group;
  private readonly temporalTrack: THREE.Group;
  private readonly temporalCursor: THREE.Mesh;
  private readonly temporalCursorHalo: THREE.Mesh;
  private readonly temporalEchoes: THREE.InstancedMesh[] = [];
  private readonly temporalEchoMaterials: THREE.Material[] = [];
  private readonly volumetricBeams: THREE.Mesh[] = [];
  private readonly beamUniforms: Array<{ uTime: { value: number }; uEventTime: { value: number }; uTint: { value: THREE.Color } }> = [];
  private readonly beamGeometry: THREE.ConeGeometry;
  private readonly nebula: THREE.Mesh;
  private readonly nebulaUniforms: { uTime: { value: number }; uEventTime: { value: number } };
  private readonly starfield: THREE.Points;
  private readonly dust: THREE.Points;
  private readonly terminal: THREE.Group;
  private readonly cold = new THREE.Color(0x7bb7c6);
  private readonly warm = new THREE.Color(0xe0bc89);
  private readonly color = new THREE.Color();
  private readonly cameraWorldPosition = new THREE.Vector3();
  private cameraTransition: {
    fromPosition: THREE.Vector3;
    toPosition: THREE.Vector3;
    fromDirection: THREE.Vector3;
    toDirection: THREE.Vector3;
    startTime: number | null;
    duration: number;
  } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.scene.background = new THREE.Color(0x01040a);
    this.scene.fog = new THREE.FogExp2(0x030812, 0.00055);
    this.camera.position.set(0, 0.08, 15.8);

    // Broad, slow nebula layers establish depth without filling the frame with UI-like stars.
    this.nebulaUniforms = {
      uTime: { value: 0 },
      uEventTime: { value: 0 },
    };
    const nebulaMaterial = new THREE.ShaderMaterial({
      uniforms: this.nebulaUniforms,
      vertexShader: nebulaVertexShader,
      fragmentShader: nebulaFragmentShader,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.nebula = new THREE.Mesh(new THREE.PlaneGeometry(150, 96), nebulaMaterial);
    this.nebula.position.set(0, 0, -58);
    this.nebula.frustumCulled = false;
    this.scene.add(this.nebula);
    this.camera.lookAt(0, 0, 0);

    // Four projected basis arrows make the coordinate system legible in 3D.
    // X/Y/Z are spatial basis vectors; W is shown as its current 4D projection.
    this.coordinateAxes = [
      new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 0), 2.2, 0xe77878, 0.24, 0.12),
      new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 0), 2.2, 0x83c89a, 0.24, 0.12),
      new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 0), 2.2, 0x83b9ef, 0.24, 0.12),
      new THREE.ArrowHelper(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(0, 0, 0), 2.2, 0xe6bd86, 0.24, 0.12),
    ];
    this.coordinateAxes.forEach((axis) => {
      axis.visible = false;
      axis.renderOrder = 10;
      this.scene.add(axis);
    });

    this.scene.add(new THREE.AmbientLight(0x7894a6, 0.23));
    const keyLight = new THREE.PointLight(0x77c4d4, 38, 65, 1.8);
    keyLight.position.set(-8, 7, 10);
    const warmLight = new THREE.PointLight(0xd4a675, 22, 52, 1.7);
    warmLight.position.set(8, -5, -8);
    const backLight = new THREE.PointLight(0x426aaf, 26, 70, 1.5);
    backLight.position.set(0, 3, -18);
    this.scene.add(keyLight, warmLight, backLight);

    // Soft procedural light shafts: transparent cone volumes aimed toward
    // the central geometry. These are a real-time approximation, not fog cards.
    this.beamGeometry = new THREE.ConeGeometry(5.4, 25, 128, 24, true);
    const beamSources = [
      { source: new THREE.Vector3(-10, 8, 15), tint: new THREE.Color(0x4b9db8) },
      { source: new THREE.Vector3(11, 5, 10), tint: new THREE.Color(0xb38a62) },
      { source: new THREE.Vector3(0, -11, -13), tint: new THREE.Color(0x426f9e) },
    ];
    beamSources.forEach(({ source, tint }) => {
      const target = new THREE.Vector3(0, 0, 0);
      const direction = target.clone().sub(source).normalize();
      const uniforms = {
        uTime: { value: 0 },
        uEventTime: { value: 0 },
        uTint: { value: tint },
      };
      const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: beamVertexShader,
        fragmentShader: beamFragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const beam = new THREE.Mesh(this.beamGeometry, material);
      beam.position.copy(source).add(target).multiplyScalar(0.5);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
      beam.renderOrder = 2;
      this.volumetricBeams.push(beam);
      this.beamUniforms.push(uniforms);
      this.scene.add(beam);
    });

    // The projected tesseract's exact 1-skeleton: 16 vertices, 32 edges.
    this.tesseractEdges = new THREE.InstancedMesh(
      this.edgeGeometry,
      this.edgeMaterial,
      this.hypercubeEdges.length,
    );
    this.tesseractEdges.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.hypercubeEdges.forEach(([a, b], index) => {
      const difference = a ^ b;
      if (difference === 8) {
        // The eight W-axis connectors are the key visual cue for the 4D link.
        this.color.set(0xe8c28e).multiplyScalar(1.18);
      } else if (a >= 8) {
        // Outer cube: pale glacial metal.
        this.color.set(0xb2d9d9).multiplyScalar(1.05);
      } else {
        // Inner cube: darker teal, distinct from the outer frame.
        this.color.set(0x477f94).multiplyScalar(0.82);
      }
      this.tesseractEdges.setColorAt(index, this.color);
    });
    if (this.tesseractEdges.instanceColor) {
      this.tesseractEdges.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.scene.add(this.tesseractEdges);

    this.tesseractNodes = new THREE.InstancedMesh(
      this.nodeGeometry,
      this.nodeMaterial,
      this.hypercubeVertices.length,
    );
    this.tesseractNodes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.hypercubeVertices.forEach((vertex, index) => {
      this.color.copy(vertex[3] > 0 ? this.warm : this.cold);
      this.tesseractNodes.setColorAt(index, this.color);
    });
    if (this.tesseractNodes.instanceColor) {
      this.tesseractNodes.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.scene.add(this.tesseractNodes);

    // The fixed-W slice is rendered as its own projected 3D cube. This makes
    // the W slider spatially legible instead of changing only the volume.
    this.sliceEdgeMaterial = new THREE.MeshBasicMaterial({
      color: 0x91dbe3,
      transparent: true,
      opacity: 0.96,
      toneMapped: false,
    });
    this.sliceNodeMaterial = new THREE.MeshBasicMaterial({
      color: 0xf0c58d,
      toneMapped: false,
    });
    this.sliceEdges = new THREE.InstancedMesh(
      this.edgeGeometry,
      this.sliceEdgeMaterial,
      this.cubeEdges.length,
    );
    this.sliceEdges.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sliceEdges.frustumCulled = false;
    this.sliceEdges.renderOrder = 5;
    this.sliceNodes = new THREE.InstancedMesh(
      this.nodeGeometry,
      this.sliceNodeMaterial,
      this.cubeVertices.length,
    );
    this.sliceNodes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sliceNodes.frustumCulled = false;
    this.sliceNodes.renderOrder = 6;
    this.scene.add(this.sliceEdges, this.sliceNodes);

    // The optional 2-skeleton layer contains the 24 square faces of the
    // tesseract. It is hidden by default so it cannot wash out the projection.
    this.cellFaceGeometry = new THREE.BufferGeometry();
    this.cellFaceGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(this.hypercubeFaces.length * 4 * 3), 3),
    );
    const faceIndices: number[] = [];
    this.hypercubeFaces.forEach((_, faceIndex) => {
      const base = faceIndex * 4;
      faceIndices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    this.cellFaceGeometry.setIndex(faceIndices);
    this.cellFaceMaterial = new THREE.MeshBasicMaterial({
      color: 0x5798aa,
      transparent: true,
      opacity: 0.052,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.cellFaces = new THREE.Mesh(this.cellFaceGeometry, this.cellFaceMaterial);
    this.cellFaces.visible = false;
    this.cellFaces.frustumCulled = false;
    this.cellFaces.renderOrder = 1;
    this.scene.add(this.cellFaces);

    // Two spatially offset temporal silhouettes show earlier orientations
    // without adding a stack of overlapping wireframe cages.
    [
      { opacity: 0.032, color: 0x67a9bd },
      { opacity: 0.012, color: 0xc4a078 },
    ].forEach(({ opacity, color }) => {
      const material = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const edges = new THREE.InstancedMesh(this.edgeGeometry, material, this.hypercubeEdges.length);
      edges.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.temporalEchoes.push(edges);
      this.temporalEchoMaterials.push(material);
      this.scene.add(edges);
    });

    // A 4D hypersphere sliced at fixed w produces a 3D sphere:
    // r(w) = sqrt(R^2 - w^2). The slider controls w in [-1, +1].
    const unitSphere = new THREE.SphereGeometry(1, 256, 160);
    this.hypersphereUniforms = {
      uTime: { value: 0 },
      uSlice: { value: 0 },
      uEventTime: { value: 0 },
      uCameraLocal: { value: new THREE.Vector3(0, 0, 20) },
    };
    const shellMaterial = new THREE.ShaderMaterial({
      uniforms: this.hypersphereUniforms,
      vertexShader: sphereVertexShader,
      fragmentShader: sphereFragmentShader,
      transparent: false,
      depthWrite: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });
    this.hypersphere = new THREE.Mesh(unitSphere, shellMaterial);
    this.hypersphere.frustumCulled = false;

    this.hypersphere.renderOrder = 8;
    this.scene.add(this.hypersphere);

    this.auraUniforms = {
      uTime: { value: 0 },
      uEventTime: { value: 0 },
    };
    const auraMaterial = new THREE.ShaderMaterial({
      uniforms: this.auraUniforms,
      vertexShader: auraVertexShader,
      fragmentShader: auraFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.hypersphereAura = new THREE.Mesh(
      new THREE.SphereGeometry(1, 160, 96),
      auraMaterial,
    );
    this.hypersphereAura.renderOrder = 7;
    this.hypersphereAura.frustumCulled = false;
    this.scene.add(this.hypersphereAura);

    // One large aperture behind the object gives scale without an atom-like orbit motif.
    this.orbitRings = new THREE.Group();
    this.orbitRings.position.set(0, 0, -5.6);
    this.orbitRings.rotation.set(0.10, -0.12, 0.035);
    const portalCore = new THREE.Mesh(
      new THREE.TorusGeometry(4.92, 0.018, 12, 280, Math.PI * 1.42),
      new THREE.MeshBasicMaterial({
        color: 0x8bb8c4,
        transparent: true,
        opacity: 0.18,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    portalCore.scale.set(1.08, 0.92, 1);
    const portalHalo = new THREE.Mesh(
      new THREE.TorusGeometry(5.10, 0.052, 10, 280, Math.PI * 1.50),
      new THREE.MeshBasicMaterial({
        color: 0x477f9a,
        transparent: true,
        opacity: 0.045,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    portalHalo.scale.set(1.08, 0.92, 1);
    this.orbitRings.add(portalCore, portalHalo);
    this.scene.add(this.orbitRings);

    // Time is represented by an open worldline, not an orbital loop.
    this.temporalTrack = new THREE.Group();
    const temporalPoints = [
      new THREE.Vector3(-9.0, -1.4, -3.2),
      new THREE.Vector3(-7.0, 2.7, -4.0),
      new THREE.Vector3(-4.0, 3.5, -4.8),
      new THREE.Vector3(-1.1, 1.7, -5.2),
      new THREE.Vector3(1.7, -1.6, -5.2),
      new THREE.Vector3(4.8, -3.0, -4.7),
      new THREE.Vector3(7.8, -0.8, -3.8),
      new THREE.Vector3(9.2, 1.8, -3.0),
    ];
    const temporalCurve = new THREE.CatmullRomCurve3(temporalPoints, false, 'catmullrom', 0.5);
    const timePath = new THREE.Mesh(
      new THREE.TubeGeometry(temporalCurve, 220, 0.012, 7, false),
      new THREE.MeshBasicMaterial({
        color: 0x91b5ba,
        transparent: true,
        opacity: 0.30,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    this.temporalTrack.add(timePath);

    const markerGeometry = new THREE.SphereGeometry(0.038, 12, 10);
    const markerMaterial = new THREE.MeshBasicMaterial({
      color: 0x739eaa,
      transparent: true,
      opacity: 0.56,
      toneMapped: false,
    });
    for (let index = 0; index <= 12; index += 1) {
      const marker = new THREE.Mesh(markerGeometry, markerMaterial);
      marker.position.copy(temporalCurve.getPoint(index / 12));
      marker.scale.setScalar(index === 6 ? 1.6 : 0.75);
      this.temporalTrack.add(marker);
    }

    this.temporalCursor = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 20, 14),
      new THREE.MeshBasicMaterial({
        color: 0xf0c58d,
        toneMapped: false,
      }),
    );
    this.temporalCursorHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.008, 7, 40),
      new THREE.MeshBasicMaterial({
        color: 0xd6ae7c,
        transparent: true,
        opacity: 0.72,
        toneMapped: false,
      }),
    );
    this.temporalCursorHalo.rotation.x = Math.PI * 0.5;
    this.temporalTrack.add(this.temporalCursor, this.temporalCursorHalo);
    this.temporalTrack.userData.temporalCurve = temporalCurve;
    this.scene.add(this.temporalTrack);

    // A distant luminous aperture gives the environment a navigable destination.
    this.terminal = new THREE.Group();
    this.terminal.position.set(0, 0, -24);
    const aperture = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.018, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0xc5d8d7, toneMapped: false }),
    );
    aperture.scale.set(1, 0.84, 1);
    const apertureGlow = new THREE.Mesh(
      new THREE.TorusGeometry(1.32, 0.045, 8, 96),
      new THREE.MeshBasicMaterial({
        color: 0x4d93a8, transparent: true, opacity: 0.23, toneMapped: false,
      }),
    );
    apertureGlow.scale.set(1, 0.84, 1);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xe3c9a0, toneMapped: false }),
    );
    core.position.z = -0.08;
    this.terminal.add(aperture, apertureGlow, core);
    this.scene.add(this.terminal);

    const starCount = 6200;
    const starPositions = new Float32Array(starCount * 3);
    let seed = 92471;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < starCount; i += 1) {
      starPositions[i * 3] = (random() - 0.5) * 150;
      starPositions[i * 3 + 1] = (random() - 0.5) * 100;
      starPositions[i * 3 + 2] = 35 - random() * 100;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMaterial = new THREE.PointsMaterial({
      color: 0x9bb6c1, size: 0.026, transparent: true, opacity: 0.38,
      depthWrite: false, sizeAttenuation: true,
    });
    this.starfield = new THREE.Points(starGeometry, starMaterial);
    this.starfield.frustumCulled = false;
    this.scene.add(this.starfield);

    const dustCount = 3200;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 7.2 + random() * 15.5;
      dustPositions[i * 3] = Math.cos(angle) * radius;
      dustPositions[i * 3 + 1] = (random() - 0.5) * 18;
      dustPositions[i * 3 + 2] = Math.sin(angle) * radius - random() * 22;
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMaterial = new THREE.PointsMaterial({
      color: 0x6b9cab, size: 0.034, transparent: true, opacity: 0.20,
      depthWrite: false, sizeAttenuation: true,
    });
    this.dust = new THREE.Points(dustGeometry, dustMaterial);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);

    this.controls = new FlyControls(this.camera, canvas);
    this.controls.movementSpeed = 2.8;
    this.controls.rollSpeed = 0.018;
    this.controls.dragToLook = true;
    this.controls.autoForward = false;
    this.controls.enabled = false;
  }

  update(
    elapsed: number,
    timeSlice: number,
    eventTime: number,
    rotationOffsets: PlaneRotationOffsets = DEFAULT_PLANE_ROTATION_OFFSETS,
    displayOptions: TesseractDisplayOptions = DEFAULT_TESSERACT_DISPLAY_OPTIONS,
  ) {
    const t = THREE.MathUtils.clamp(eventTime, -1, 1);
    this.tesseractEdges.visible = displayOptions.edges;
    this.tesseractNodes.visible = displayOptions.vertices;
    this.cellFaces.visible = displayOptions.cells;
    this.coordinateAxes.forEach((axis, index) => {
      const basis = COORDINATE_BASIS_4D[index];
      if (!basis) return;
      const rotated = rotate4D(basis, t * Math.PI * 1.6,
        0.10 + Math.sin(t * Math.PI * 0.52) * 0.035,
        0.08 + Math.sin(t * Math.PI * 0.43 + 1.1) * 0.030,
        0.06 + Math.sin(t * Math.PI * 0.38 + 2.0) * 0.025,
        rotationOffsets);
      const projectedAxis = project4D(rotated, 2.2);
      const axisLength = projectedAxis.length();
      if (axisLength > 1e-4) {
        axis.position.set(0, 0, 0);
        axis.setDirection(projectedAxis.normalize());
        axis.setLength(axisLength, 0.24, 0.12);
      }
      axis.visible = displayOptions.axes;
    });
    // T is an actual state coordinate: when playback is paused, the main
    // 4D projection holds its exact orientation. Ambient plasma still flows.
    this.updateCameraTransition(elapsed);
    const time = t * Math.PI * 1.6;
    const xwPhase = 0.10 + Math.sin(t * Math.PI * 0.52) * 0.035;
    const ywPhase = 0.08 + Math.sin(t * Math.PI * 0.43 + 1.1) * 0.030;
    const zwPhase = 0.06 + Math.sin(t * Math.PI * 0.38 + 2.0) * 0.025;

    const projected = this.hypercubeVertices.map((vertex) => {
      const rotated = rotate4D(vertex, time, xwPhase, ywPhase, zwPhase, rotationOffsets);
      return project4D(rotated, 2.92);
    });

    const facePositions = this.cellFaceGeometry.getAttribute('position') as THREE.BufferAttribute;
    this.hypercubeFaces.forEach((face, faceIndex) => {
      face.forEach((vertexIndex, cornerIndex) => {
        const point = projected[vertexIndex];
        facePositions.setXYZ(faceIndex * 4 + cornerIndex, point.x, point.y, point.z);
      });
    });
    facePositions.needsUpdate = true;
    this.cellFaceGeometry.computeVertexNormals();

    this.hypercubeEdges.forEach(([a, b], index) => {
      setCylinderBetween(this.dummy, projected[a], projected[b]);
      const isWConnector = (a ^ b) === 8;
      this.dummy.scale.x = isWConnector ? 0.78 : 1.0;
      this.dummy.scale.z = isWConnector ? 0.78 : 1.0;
      this.dummy.updateMatrix();
      this.tesseractEdges.setMatrixAt(index, this.dummy.matrix);
    });

    this.hypercubeVertices.forEach((vertex, index) => {
      this.dummy.position.copy(projected[index]);
      this.dummy.scale.setScalar(vertex[3] > 0 ? 1.0 : 0.86);
      this.dummy.updateMatrix();
      this.tesseractNodes.setMatrixAt(index, this.dummy.matrix);
    });

    this.temporalEchoes.forEach((echo, echoIndex) => {
      const age = echoIndex === 0 ? 0.34 : 0.72;
      const echoEvent = THREE.MathUtils.clamp(t - age * 0.22, -1, 1);
      const echoTime = echoEvent * Math.PI * 1.6;
      const echoXw = 0.10 + Math.sin(echoEvent * Math.PI * 0.52) * 0.035;
      const echoYw = 0.08 + Math.sin(echoEvent * Math.PI * 0.43 + 1.1) * 0.030;
      const echoZw = 0.06 + Math.sin(echoEvent * Math.PI * 0.38 + 2.0) * 0.025;
      const trailOffset = new THREE.Vector3(
        -age * 0.68,
        age * (echoIndex === 0 ? 0.18 : -0.12),
        -age * 0.44,
      );
      const echoProjected = this.hypercubeVertices.map((vertex) => {
        return project4D(rotate4D(vertex, echoTime, echoXw, echoYw, echoZw, rotationOffsets), 2.92).add(trailOffset);
      });
      this.hypercubeEdges.forEach(([a, b], edgeIndex) => {
        setCylinderBetween(this.dummy, echoProjected[a], echoProjected[b]);
        this.dummy.scale.x = 0.68;
        this.dummy.scale.z = 0.68;
        this.dummy.updateMatrix();
        echo.setMatrixAt(edgeIndex, this.dummy.matrix);
      });
      echo.instanceMatrix.needsUpdate = true;
    });

    const normalizedW = THREE.MathUtils.clamp(timeSlice, -1, 1);
    const sliceRadius = 4.45 * hypersphereSliceRadius(normalizedW);
    const showSlice = displayOptions.slice && sliceRadius > 0.12;
    const sliceProjected = makeCubeVertices(normalizedW).map((vertex) =>
      project4D(rotate4D(vertex, time, xwPhase, ywPhase, zwPhase, rotationOffsets), 2.92)
    );
    this.cubeEdges.forEach(([a, b], index) => {
      setCylinderBetween(this.dummy, sliceProjected[a], sliceProjected[b]);
      this.dummy.scale.x = 1.18;
      this.dummy.scale.z = 1.18;
      this.dummy.updateMatrix();
      this.sliceEdges.setMatrixAt(index, this.dummy.matrix);
    });
    sliceProjected.forEach((point, index) => {
      this.dummy.position.copy(point);
      this.dummy.scale.setScalar(0.88);
      this.dummy.updateMatrix();
      this.sliceNodes.setMatrixAt(index, this.dummy.matrix);
    });
    this.sliceEdges.visible = showSlice;
    this.sliceNodes.visible = showSlice;
    this.sliceEdges.instanceMatrix.needsUpdate = true;
    this.sliceNodes.instanceMatrix.needsUpdate = true;
    this.hypersphere.visible = sliceRadius > 0.035;
    this.hypersphere.scale.setScalar(Math.max(0.001, sliceRadius));
    this.hypersphereAura.visible = this.hypersphere.visible;
    this.hypersphereAura.scale.setScalar(Math.max(0.001, sliceRadius * 1.055));
    this.hypersphere.updateMatrixWorld();
    if (this.hypersphere.visible) {
      this.camera.getWorldPosition(this.cameraWorldPosition);
      this.hypersphere.worldToLocal(this.cameraWorldPosition);
      this.hypersphereUniforms.uCameraLocal.value.copy(this.cameraWorldPosition);
    }
    this.hypersphereUniforms.uTime.value = elapsed;
    this.hypersphereUniforms.uSlice.value = normalizedW;
    this.hypersphereUniforms.uEventTime.value = t;
    this.auraUniforms.uTime.value = elapsed;
    this.auraUniforms.uEventTime.value = t;
    this.nebulaUniforms.uTime.value = elapsed;
    this.nebulaUniforms.uEventTime.value = t;
    this.beamUniforms.forEach((uniforms) => {
      uniforms.uTime.value = elapsed;
      uniforms.uEventTime.value = t;
    });

    const temporalCurve = this.temporalTrack.userData.temporalCurve as THREE.CatmullRomCurve3;
    this.temporalCursor.position.copy(temporalCurve.getPoint((t + 1) * 0.5));
    this.temporalCursorHalo.position.copy(this.temporalCursor.position);
    this.temporalCursorHalo.rotation.z = t * 0.32;
    this.orbitRings.rotation.z = 0.035 + Math.sin(time * 0.09) * 0.012;
    this.hypersphere.rotation.y = time * 0.018;
    this.hypersphere.rotation.x = Math.sin(time * 0.09) * 0.025;
    this.hypersphereAura.rotation.copy(this.hypersphere.rotation);
    this.terminal.rotation.z = Math.sin(time * 0.14) * 0.035;
    this.starfield.rotation.y = elapsed * 0.00045;
    this.dust.rotation.y = elapsed * 0.009;

    this.tesseractEdges.instanceMatrix.needsUpdate = true;
    this.tesseractNodes.instanceMatrix.needsUpdate = true;
  }

  private startCameraTransition(
    targetPosition: THREE.Vector3,
    targetLookAt: THREE.Vector3,
    duration: number,
  ) {
    const fromDirection = this.camera.getWorldDirection(new THREE.Vector3());
    const toDirection = targetLookAt.clone().sub(targetPosition).normalize();
    this.cameraTransition = {
      fromPosition: this.camera.position.clone(),
      toPosition: targetPosition,
      fromDirection,
      toDirection,
      startTime: null,
      duration,
    };
    this.controls.enabled = false;
  }

  cancelCameraTransition() {
    this.cameraTransition = null;
    this.controls.enabled = false;
  }

  private updateCameraTransition(elapsed: number) {
    const transition = this.cameraTransition;
    if (!transition) return;

    if (transition.startTime === null) transition.startTime = elapsed;
    const progress = THREE.MathUtils.clamp(
      (elapsed - transition.startTime) / transition.duration,
      0,
      1,
    );
    const eased = progress * progress * (3 - 2 * progress);
    this.camera.position.lerpVectors(
      transition.fromPosition,
      transition.toPosition,
      eased,
    );
    const lookDirection = transition.fromDirection
      .clone()
      .lerp(transition.toDirection, eased)
      .normalize();
    this.camera.lookAt(this.camera.position.clone().add(lookDirection));
    this.camera.updateMatrixWorld(true);

    if (progress >= 1) {
      this.cameraTransition = null;
      this.controls.enabled = true;
    }
  }

  enterVolume(normalizedW: number): boolean {
    const w = THREE.MathUtils.clamp(normalizedW, -1, 1);
    const radius = 4.45 * hypersphereSliceRadius(w);
    if (radius < 0.22) return false;

    const targetPosition = new THREE.Vector3(0.12, -0.05, radius * 0.26);
    const targetLookAt = new THREE.Vector3(0, 0, -radius * 0.85);
    this.startCameraTransition(targetPosition, targetLookAt, 3.2);
    return true;
  }

  resetView() {
    this.startCameraTransition(
      new THREE.Vector3(0, 0.08, 15.8),
      new THREE.Vector3(0, 0, 0),
      2.4,
    );
  }

  resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.controls.dispose();
    this.nebula.geometry.dispose();
    (this.nebula.material as THREE.Material).dispose();
    this.edgeGeometry.dispose();
    this.nodeGeometry.dispose();
    this.edgeMaterial.dispose();
    this.nodeMaterial.dispose();
    this.temporalEchoes.forEach((echo) => echo.dispose());
    this.temporalEchoMaterials.forEach((material) => material.dispose());
    this.volumetricBeams.forEach((beam) => {
      (beam.material as THREE.Material).dispose();
      this.scene.remove(beam);
    });
    this.beamGeometry.dispose();
    this.tesseractEdges.dispose();
    this.tesseractNodes.dispose();
    this.coordinateAxes.forEach((axis) => {
      this.scene.remove(axis);
      axis.line.geometry.dispose();
      (axis.line.material as THREE.Material).dispose();
      axis.cone.geometry.dispose();
      (axis.cone.material as THREE.Material).dispose();
    });
    this.sliceEdges.dispose();
    this.sliceNodes.dispose();
    this.sliceEdgeMaterial.dispose();
    this.sliceNodeMaterial.dispose();
    this.cellFaceGeometry.dispose();
    this.cellFaceMaterial.dispose();

    this.hypersphere.geometry.dispose();
    (this.hypersphere.material as THREE.Material).dispose();
    this.hypersphereAura.geometry.dispose();
    (this.hypersphereAura.material as THREE.Material).dispose();

    this.temporalTrack.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        (object.material as THREE.Material).dispose();
      }
    });
    this.orbitRings.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        (object.material as THREE.Material).dispose();
      }
    });
    this.terminal.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        (object.material as THREE.Material).dispose();
      }
    });
    this.starfield.geometry.dispose();
    (this.starfield.material as THREE.Material).dispose();
    this.dust.geometry.dispose();
    (this.dust.material as THREE.Material).dispose();
  }
}
