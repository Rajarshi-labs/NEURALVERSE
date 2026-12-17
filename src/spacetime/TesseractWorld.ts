import * as THREE from 'three';
import { FlyControls } from 'three/addons/controls/FlyControls.js';

type Edge = [number, number];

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

function makeCubeFaces(): number[][] {
  const faces: number[][] = [];
  for (let fixedAxis = 0; fixedAxis < 3; fixedAxis += 1) {
    const otherAxes = [0, 1, 2].filter((axis) => axis !== fixedAxis);
    for (let fixedValue = 0; fixedValue < 2; fixedValue += 1) {
      const vertexIndex = (a: number, b: number) => {
        const bits = [0, 0, 0];
        bits[fixedAxis] = fixedValue;
        bits[otherAxes[0]] = a;
        bits[otherAxes[1]] = b;
        return bits[0] + (bits[1] << 1) + (bits[2] << 2);
      };
      faces.push([
        vertexIndex(0, 0),
        vertexIndex(1, 0),
        vertexIndex(1, 1),
        vertexIndex(0, 1),
      ]);
    }
  }
  return faces;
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
  point: number[],
  time: number,
  xwPhase: number,
  ywPhase: number,
  zwPhase: number,
): number[] {
  let output = [...point];
  // Two independent double rotations in orthogonal 4D planes.
  output = rotatePlane(output, 0, 1, time * 0.075);
  output = rotatePlane(output, 2, 3, time * 0.052 + zwPhase * 0.35);
  output = rotatePlane(output, 0, 3, time * 0.105 + xwPhase * 0.55);
  output = rotatePlane(output, 1, 2, time * 0.082 + ywPhase * 0.45);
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
varying vec3 vLocalPosition;
varying vec3 vViewNormal;
varying vec3 vViewPosition;

float hash3(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash3(i);
  float b = hash3(i + vec3(1.0, 0.0, 0.0));
  float c = hash3(i + vec3(0.0, 1.0, 0.0));
  float d = hash3(i + vec3(1.0, 1.0, 0.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
void main() {
  vec3 N = normalize(vViewNormal);
  vec3 V = normalize(vViewPosition);
  float ndv = max(0.0, dot(N, V));
  float fresnel = pow(1.0 - ndv, 2.35);
  float longitude = atan(vLocalPosition.z, vLocalPosition.x);
  float latitude = asin(clamp(vLocalPosition.y, -1.0, 1.0));
  vec3 flowPosition = vLocalPosition * 4.2
    + vec3(uEventTime * 2.8, uTime * 0.018, uSlice * 1.4);
  float cloudA = noise3(flowPosition);
  float cloudB = noise3(vLocalPosition * 11.5 + vec3(-uTime * 0.025, uEventTime * 4.0, 5.3));
  float filamentA = sin(longitude * 19.0 + latitude * 13.0 - uTime * 0.14 + cloudA * 7.0 + uEventTime * 3.0);
  float filamentB = sin(longitude * 37.0 - latitude * 21.0 + uTime * 0.09 + cloudB * 6.0);
  float filaments = pow(max(0.0, 0.5 + 0.5 * filamentA), 5.0);
  float fineFilaments = pow(max(0.0, 0.5 + 0.5 * filamentB), 8.0);
  float cloudStructure = smoothstep(0.20, 0.82, cloudA * 0.68 + cloudB * 0.32);

  vec3 abyss = vec3(0.006, 0.023, 0.041);
  vec3 ocean = vec3(0.018, 0.17, 0.23);
  vec3 ion = vec3(0.08, 0.48, 0.59);
  vec3 champagne = vec3(0.76, 0.52, 0.30);
  vec3 color = mix(abyss, ocean, 0.22 + cloudStructure * 0.48);
  color = mix(color, ion, fresnel * 0.62 + filaments * 0.17);
  color += vec3(0.04, 0.21, 0.28) * filaments * (0.32 + cloudA);
  color += vec3(0.13, 0.31, 0.36) * fineFilaments * 0.30;
  float temporalEdge = 0.5 + 0.5 * sin(uEventTime * 3.14159 + longitude * 2.2);
  color = mix(color, champagne, fresnel * 0.18 + temporalEdge * fresnel * 0.12);

  vec3 lightDirection = normalize(vec3(-0.45, 0.72, 0.52));
  float specular = pow(max(0.0, dot(reflect(-lightDirection, N), V)), 42.0);
  float rim = pow(1.0 - ndv, 4.2);
  color += vec3(0.40, 0.62, 0.68) * specular * 0.34;
  color += vec3(0.04, 0.23, 0.34) * rim * 0.65;

  float alpha = 0.025 + fresnel * 0.46 + cloudStructure * 0.055
    + filaments * fresnel * 0.16 + fineFilaments * 0.025;
  gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.72));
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
  for (int octave = 0; octave < 4; octave++) {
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
  float cloud = smoothstep(0.40, 0.78, broad * 0.75 + detail * 0.28 + filament * 0.16);
  float mask = exp(-dot(p * vec2(0.72, 1.1), p * vec2(0.72, 1.1)) * 1.2);
  vec3 navy = vec3(0.002, 0.006, 0.014);
  vec3 blue = vec3(0.008, 0.035, 0.075);
  vec3 teal = vec3(0.012, 0.075, 0.095);
  vec3 amber = vec3(0.085, 0.040, 0.020);
  vec3 color = navy;
  color += blue * cloud * mask * 1.7;
  color += teal * smoothstep(0.48, 0.82, detail) * mask * 0.8;
  color += amber * smoothstep(0.58, 0.86, broad + filament * 0.12) * mask * 0.38;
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
  float alpha = density * 0.21;
  vec3 color = uTint * (1.75 + turbulence * 0.60);
  gl_FragColor = vec4(color, alpha);
}
`;

export class TesseractWorld {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 260);
  readonly controls: FlyControls;

  private readonly hypercubeVertices = makeHypercubeVertices();
  private readonly hypercubeEdges = makeHypercubeEdges();
  private readonly cubeFaces = makeCubeFaces();
  private readonly dummy = new THREE.Object3D();
  private readonly edgeGeometry = new THREE.CylinderGeometry(0.011, 0.011, 1, 10, 1, false);
  private readonly nodeGeometry = new THREE.SphereGeometry(0.064, 20, 16);
  private readonly edgeMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.58,
    roughness: 0.24,
    emissive: 0x1a4657,
    emissiveIntensity: 0.72,
    toneMapped: false,
  });
  private readonly nodeMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.36,
    roughness: 0.19,
    emissive: 0x315b68,
    emissiveIntensity: 0.95,
    toneMapped: false,
  });
  private readonly tesseractEdges: THREE.InstancedMesh;
  private readonly tesseractNodes: THREE.InstancedMesh;
  private readonly cellMeshes: THREE.Mesh[] = [];
  private readonly cellGeometries: THREE.BufferGeometry[] = [];
  private readonly cellIndexMaps: number[][] = [];
  private readonly hypersphere: THREE.Mesh;
  private readonly hypersphereWire: THREE.LineSegments;
  private readonly hypersphereUniforms: { uTime: { value: number }; uSlice: { value: number }; uEventTime: { value: number } };
  private readonly orbitRings: THREE.Group;
  private readonly temporalTrack: THREE.Group;
  private readonly temporalCursor: THREE.Mesh;
  private readonly temporalCursorHalo: THREE.Mesh;
  private readonly temporalEchoes: Array<{ edges: THREE.InstancedMesh; nodes: THREE.InstancedMesh }> = [];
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

  constructor(canvas: HTMLCanvasElement) {
    this.scene.background = new THREE.Color(0x01040a);
    this.scene.fog = new THREE.FogExp2(0x030812, 0.0011);
    this.camera.position.set(0, 0.15, 20);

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

    this.scene.add(new THREE.AmbientLight(0x7894a6, 0.36));
    const keyLight = new THREE.PointLight(0x77c4d4, 38, 65, 1.8);
    keyLight.position.set(-8, 7, 10);
    const warmLight = new THREE.PointLight(0xd4a675, 22, 52, 1.7);
    warmLight.position.set(8, -5, -8);
    const backLight = new THREE.PointLight(0x426aaf, 26, 70, 1.5);
    backLight.position.set(0, 3, -18);
    this.scene.add(keyLight, warmLight, backLight);

    // Soft procedural light shafts: transparent cone volumes aimed toward
    // the central geometry. These are a real-time approximation, not fog cards.
    this.beamGeometry = new THREE.ConeGeometry(5.4, 25, 48, 12, true);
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
      const isWEdge = difference === 8;
      this.color.copy(isWEdge ? this.warm : this.cold);
      this.color.multiplyScalar(isWEdge ? 1.75 : 0.78);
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

    // Temporal afterimages: three earlier states trail the live 4D projection.
    // Their low-opacity geometry is separate from the W cross-section control.
    [0.115, 0.068, 0.038].forEach((opacity, index) => {
      const echoEdgeMaterial = new THREE.MeshBasicMaterial({
        color: index === 0 ? 0x5796a9 : 0x416b82,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const echoNodeMaterial = new THREE.MeshBasicMaterial({
        color: 0xd0b18a,
        transparent: true,
        opacity: opacity * 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const edges = new THREE.InstancedMesh(this.edgeGeometry, echoEdgeMaterial, this.hypercubeEdges.length);
      const nodes = new THREE.InstancedMesh(this.nodeGeometry, echoNodeMaterial, this.hypercubeVertices.length);
      edges.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      nodes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.temporalEchoes.push({ edges, nodes });
      this.temporalEchoMaterials.push(echoEdgeMaterial, echoNodeMaterial);
      this.scene.add(edges, nodes);
    });

    // A tesseract has eight cubic cells. Each cell is rendered as a subtle
    // translucent 3D boundary, rather than as a stack of unrelated boxes.
    for (let axis = 0; axis < 4; axis += 1) {
      for (const fixedSign of [-1, 1]) {
        const localToGlobal = cellVertexIndices(axis, fixedSign);
        const triangleIndices: number[] = [];
        this.cubeFaces.forEach((face) => {
          triangleIndices.push(
            localToGlobal[face[0]], localToGlobal[face[1]], localToGlobal[face[2]],
            localToGlobal[face[0]], localToGlobal[face[2]], localToGlobal[face[3]],
          );
        });
        this.cellIndexMaps.push(triangleIndices);

        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(triangleIndices.length * 3);
        geometry.setAttribute(
          'position',
          new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage),
        );
        geometry.computeVertexNormals();

        const baseColor = axis === 3
          ? new THREE.Color(fixedSign > 0 ? 0x896c4d : 0x416d7b)
          : new THREE.Color(axis === 0 ? 0x3c7289 : axis === 1 ? 0x527f8b : 0x61788e);
        const material = new THREE.MeshStandardMaterial({
          color: baseColor,
          emissive: baseColor,
          emissiveIntensity: 0.12,
          metalness: 0.30,
          roughness: 0.34,
          transparent: true,
          opacity: axis === 3 ? 0.022 : 0.012,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.frustumCulled = false;
        this.cellGeometries.push(geometry);
        this.cellMeshes.push(mesh);
        this.scene.add(mesh);
      }
    }

    // A 4D hypersphere sliced at fixed w produces a 3D sphere:
    // r(w) = sqrt(R^2 - w^2). The slider controls w in [-1, +1].
    const unitSphere = new THREE.SphereGeometry(1, 112, 72);
    this.hypersphereUniforms = {
      uTime: { value: 0 },
      uSlice: { value: 0 },
      uEventTime: { value: 0 },
    };
    const shellMaterial = new THREE.ShaderMaterial({
      uniforms: this.hypersphereUniforms,
      vertexShader: sphereVertexShader,
      fragmentShader: sphereFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
    });
    this.hypersphere = new THREE.Mesh(unitSphere, shellMaterial);
    this.hypersphere.frustumCulled = false;
    this.scene.add(this.hypersphere);

    const wireGeometry = new THREE.WireframeGeometry(new THREE.SphereGeometry(1, 22, 14));
    const wireMaterial = new THREE.LineBasicMaterial({
      color: 0x83bdca,
      transparent: true,
      opacity: 0.035,
      depthWrite: false,
      toneMapped: false,
    });
    this.hypersphereWire = new THREE.LineSegments(wireGeometry, wireMaterial);
    this.hypersphereWire.frustumCulled = false;
    this.scene.add(this.hypersphereWire);

    // One large aperture behind the object gives scale without an atom-like orbit motif.
    this.orbitRings = new THREE.Group();
    this.orbitRings.position.set(0, 0, -5.6);
    this.orbitRings.rotation.set(0.10, -0.12, 0.035);
    const portalCore = new THREE.Mesh(
      new THREE.TorusGeometry(5.45, 0.024, 10, 280),
      new THREE.MeshBasicMaterial({
        color: 0x8bb8c4,
        transparent: true,
        opacity: 0.26,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    portalCore.scale.set(1.08, 0.92, 1);
    const portalHalo = new THREE.Mesh(
      new THREE.TorusGeometry(5.72, 0.085, 8, 280),
      new THREE.MeshBasicMaterial({
        color: 0x477f9a,
        transparent: true,
        opacity: 0.075,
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

    const starCount = 2200;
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

    const dustCount = 1100;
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
    this.controls.movementSpeed = 4.8;
    this.controls.rollSpeed = 0.018;
    this.controls.dragToLook = true;
    this.controls.autoForward = false;
    this.controls.enabled = false;
  }

  update(elapsed: number, timeSlice: number, eventTime: number) {
    const t = THREE.MathUtils.clamp(eventTime, -1, 1);
    // Continuous motion gives the field life; eventTime selects a distinct
    // historical/future state independently of the spatial W-coordinate.
    const time = elapsed * 0.035 + t * Math.PI * 1.6;
    const xwPhase = 0.10 + Math.sin(time * 0.10) * 0.035;
    const ywPhase = 0.08 + Math.sin(time * 0.085 + 1.1) * 0.030;
    const zwPhase = 0.06 + Math.sin(time * 0.075 + 2.0) * 0.025;

    const projected = this.hypercubeVertices.map((vertex) => {
      const rotated = rotate4D(vertex, time, xwPhase, ywPhase, zwPhase);
      return project4D(rotated, 3.15);
    });

    this.hypercubeEdges.forEach(([a, b], index) => {
      setCylinderBetween(this.dummy, projected[a], projected[b]);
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
      const age = (echoIndex + 1) * 0.38;
      const echoTime = time - age * 1.65;
      const trailOffset = new THREE.Vector3(-age * 0.95, Math.sin(t * Math.PI + echoIndex * 0.7) * age * 0.34, -age * 0.42);
      const echoProjected = this.hypercubeVertices.map((vertex) => {
        return project4D(rotate4D(vertex, echoTime, xwPhase, ywPhase, zwPhase), 3.15).add(trailOffset);
      });

      this.hypercubeEdges.forEach(([a, b], edgeIndex) => {
        setCylinderBetween(this.dummy, echoProjected[a], echoProjected[b]);
        this.dummy.scale.x = 0.72;
        this.dummy.scale.z = 0.72;
        this.dummy.updateMatrix();
        echo.edges.setMatrixAt(edgeIndex, this.dummy.matrix);
      });

      echoProjected.forEach((position, vertexIndex) => {
        this.dummy.position.copy(position);
        this.dummy.scale.setScalar(0.72);
        this.dummy.updateMatrix();
        echo.nodes.setMatrixAt(vertexIndex, this.dummy.matrix);
      });
      echo.edges.instanceMatrix.needsUpdate = true;
      echo.nodes.instanceMatrix.needsUpdate = true;
    });

    this.cellMeshes.forEach((mesh, cellIndex) => {
      const positions = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const map = this.cellIndexMaps[cellIndex];
      for (let i = 0; i < map.length; i += 1) {
        const point = projected[map[i]];
        positions.setXYZ(i, point.x, point.y, point.z);
      }
      positions.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    });

    const normalizedW = THREE.MathUtils.clamp(timeSlice, -1, 1);
    const sliceRadius = 4.15 * hypersphereSliceRadius(normalizedW);
    this.hypersphere.scale.setScalar(sliceRadius);
    this.hypersphereWire.scale.setScalar(sliceRadius * 1.003);
    this.hypersphereUniforms.uTime.value = elapsed;
    this.hypersphereUniforms.uSlice.value = normalizedW;
    this.hypersphereUniforms.uEventTime.value = t;
    this.nebulaUniforms.uTime.value = elapsed;
    this.nebulaUniforms.uEventTime.value = t;
    this.beamUniforms.forEach((uniforms) => {
      uniforms.uTime.value = elapsed;
      uniforms.uEventTime.value = t;
    });

    const temporalCurve = this.temporalTrack.userData.temporalCurve as THREE.CatmullRomCurve3;
    this.temporalCursor.position.copy(temporalCurve.getPoint((t + 1) * 0.5));
    this.temporalCursorHalo.position.copy(this.temporalCursor.position);
    this.temporalCursorHalo.rotation.z = elapsed * 0.32;
    this.orbitRings.rotation.z = 0.035 + Math.sin(time * 0.09) * 0.012;
    this.hypersphere.rotation.y = elapsed * 0.018 + t * 0.10;
    this.hypersphere.rotation.x = Math.sin(elapsed * 0.09) * 0.025;
    this.terminal.rotation.z = Math.sin(time * 0.14) * 0.035;
    this.starfield.rotation.y = elapsed * 0.00045;
    this.dust.rotation.y = elapsed * 0.009;

    this.tesseractEdges.instanceMatrix.needsUpdate = true;
    this.tesseractNodes.instanceMatrix.needsUpdate = true;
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
    this.temporalEchoes.forEach((echo) => {
      echo.edges.dispose();
      echo.nodes.dispose();
    });
    this.temporalEchoMaterials.forEach((material) => material.dispose());
    this.volumetricBeams.forEach((beam) => {
      (beam.material as THREE.Material).dispose();
      this.scene.remove(beam);
    });
    this.beamGeometry.dispose();
    this.tesseractEdges.dispose();
    this.tesseractNodes.dispose();

    this.cellMeshes.forEach((mesh) => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    });
    this.hypersphere.geometry.dispose();
    (this.hypersphere.material as THREE.Material).dispose();
    this.hypersphereWire.geometry.dispose();
    (this.hypersphereWire.material as THREE.Material).dispose();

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
