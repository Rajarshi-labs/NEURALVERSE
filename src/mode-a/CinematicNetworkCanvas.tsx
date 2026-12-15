import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { FlyControls } from 'three/addons/controls/FlyControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NETWORK_SIZES, type NetworkSnapshot } from '../engine/mlp';

type Props = {
  snapshot: NetworkSnapshot;
  onSelect: (layer: number, neuron: number) => void;
  selected: string | null;
  running: boolean;
};

type NodeMeta = {
  layer: number;
  neuron: number;
  position: THREE.Vector3;
};

type EdgeMeta = {
  from: number;
  to: number;
  layer: number;
  source: number;
  target: number;
  phase: number;
  path: THREE.Vector3[];
};

type BranchMeta = {
  node: number;
  firstVertex: number;
  vertexCount: number;
};

const PATH_SEGMENTS = 10;
const BRANCH_SEGMENTS = 5;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function buildNetwork() {
  const sizes = [...NETWORK_SIZES];
  const nodes: NodeMeta[] = [];
  const offsets: number[] = [];
  const layerX = sizes.map((_, index) => (index - (sizes.length - 1) / 2) * 17.5);

  sizes.forEach((size, layer) => {
    offsets[layer] = nodes.length;
    for (let neuron = 0; neuron < size; neuron += 1) {
      let y = 0;
      let z = 0;
      let xDrift = 0;
      if (layer === 0) {
        y = neuron === 0 ? -1.6 : 1.6;
        z = neuron === 0 ? -0.5 : 0.5;
      } else if (layer === sizes.length - 1) {
        y = 0;
        z = 0;
      } else {
        // Fibonacci points distributed on a 3D spherical volume, not a flat disc.
        const vertical = 1 - (2 * (neuron + 0.5)) / size;
        const radial = Math.sqrt(Math.max(0, 1 - vertical * vertical));
        const angle = neuron * GOLDEN_ANGLE + layer * 0.71;
        const radius = 8.4 * Math.cbrt((neuron + 0.5) / size);
        y = vertical * radius;
        z = Math.sin(angle) * radial * radius;
        xDrift = Math.cos(angle) * radial * radius * 0.58;
      }
      nodes.push({
        layer,
        neuron,
        position: new THREE.Vector3(layerX[layer] + xDrift, y, z),
      });
    }
  });

  const edges: EdgeMeta[] = [];
  let edgeIndex = 0;
  for (let layer = 0; layer < sizes.length - 1; layer += 1) {
    for (let target = 0; target < sizes[layer + 1]; target += 1) {
      for (let source = 0; source < sizes[layer]; source += 1) {
        const from = offsets[layer] + source;
        const to = offsets[layer + 1] + target;
        const start = nodes[from].position;
        const end = nodes[to].position;
        const angle = source * 0.71 + target * 0.39 + layer * 1.7;
        const offsetY = Math.sin(angle) * 2.8;
        const offsetZ = Math.cos(angle * 0.83) * 2.8;
        const controlA = start.clone().lerp(end, 0.34).add(new THREE.Vector3(0, offsetY, offsetZ));
        const controlB = start.clone().lerp(end, 0.68).add(new THREE.Vector3(0, offsetY * 0.72, -offsetZ * 0.72));
        const curve = new THREE.CatmullRomCurve3([start.clone(), controlA, controlB, end.clone()]);
        edges.push({
          from,
          to,
          layer,
          source,
          target,
          phase: (edgeIndex * 0.61803398875) % 1,
          path: curve.getPoints(PATH_SEGMENTS),
        });
        edgeIndex += 1;
      }
    }
  }

  const branches: { node: number; points: THREE.Vector3[] }[] = [];
  nodes.forEach((node, nodeIndex) => {
    if (node.layer === 0 || node.layer === sizes.length - 1) return;
    for (let branch = 0; branch < 9; branch += 1) {
      const angle = branch * GOLDEN_ANGLE + node.neuron * 0.31 + node.layer * 0.67;
      const elevation = Math.sin(branch * 2.17 + node.neuron * 0.19) * 0.78;
      const direction = new THREE.Vector3(
        Math.cos(angle) * Math.sqrt(1 - elevation * elevation),
        elevation,
        Math.sin(angle) * Math.sqrt(1 - elevation * elevation),
      ).normalize();
      const length = 0.55 + ((node.neuron * 7 + branch * 3 + node.layer) % 9) * 0.12;
      const start = node.position.clone();
      const end = start.clone().addScaledVector(direction, length);
      const bend = start.clone().lerp(end, 0.53).add(
        new THREE.Vector3(Math.sin(angle * 1.7) * 0.2, Math.cos(angle * 1.3) * 0.22, Math.sin(elevation * 2) * 0.2),
      );
      const curve = new THREE.CatmullRomCurve3([start, bend, end]);
      branches.push({ node: nodeIndex, points: curve.getPoints(BRANCH_SEGMENTS) });
    }
  });

  return { nodes, edges, branches, layerX };
}

const axonVertex = [
  'attribute vec3 color;',
  'attribute float aEnergy;',
  'varying vec3 vColor;',
  'varying float vEnergy;',
  'varying float vDepth;',
  'void main() {',
  '  vColor = color;',
  '  vEnergy = aEnergy;',
  '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
  '  vDepth = -mvPosition.z;',
  '  gl_Position = projectionMatrix * mvPosition;',
  '}',
].join('\n');

const axonTubeVertex = [
  'attribute vec3 color;',
  'attribute float aEnergy;',
  'varying vec3 vColor;',
  'varying float vEnergy;',
  'varying float vDepth;',
  'varying float vLight;',
  'void main() {',
  '  vColor = color;',
  '  vEnergy = aEnergy;',
  '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
  '  vec3 n = normalize(normalMatrix * normal);',
  '  vLight = 0.38 + 0.62 * abs(dot(n, normalize(vec3(0.35, 0.55, 0.76))));',
  '  vDepth = -mvPosition.z;',
  '  gl_Position = projectionMatrix * mvPosition;',
  '}',
].join('\n');

const axonTubeFragment = [
  'uniform float uTime;',
  'varying vec3 vColor;',
  'varying float vEnergy;',
  'varying float vDepth;',
  'varying float vLight;',
  'void main() {',
  '  if (vEnergy < 0.045) discard;',
  '  float haze = exp(-max(0.0, vDepth - 8.0) * 0.008);',
  '  float travelling = 0.97 + 0.03 * sin(uTime * 0.7 + vDepth * 0.11);',
  '  float alpha = (0.025 + vEnergy * 0.15) * haze;',
  '  vec3 tone = vColor * (0.38 + vEnergy * 0.82) * vLight * travelling;',
  '  gl_FragColor = vec4(tone, alpha);',
  '}',
].join('\n');

const branchFragment = [
  'varying vec3 vColor;',
  'varying float vEnergy;',
  'varying float vDepth;',
  'void main() {',
  '  if (vEnergy < 0.06) discard;',
  '  float haze = exp(-max(0.0, vDepth - 6.0) * 0.01);',
  '  float alpha = (0.025 + vEnergy * 0.18) * haze;',
  '  gl_FragColor = vec4(vColor * (0.38 + vEnergy * 0.72), alpha);',
  '}',
].join('\n');

const pointVertex = [
  'attribute vec3 color;',
  'attribute float aEnergy;',
  'attribute float aSize;',
  'varying vec3 vColor;',
  'varying float vEnergy;',
  'varying float vDepth;',
  'void main() {',
  '  vColor = color;',
  '  vEnergy = aEnergy;',
  '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
  '  vDepth = -mvPosition.z;',
  '  gl_PointSize = clamp(aSize * (16.0 / max(1.0, vDepth)), 0.7, 4.0);',
  '  gl_Position = projectionMatrix * mvPosition;',
  '}',
].join('\n');

const signalFragment = [
  'varying vec3 vColor;',
  'varying float vEnergy;',
  'varying float vDepth;',
  'void main() {',
  '  if (vEnergy < 0.12) discard;',
  '  vec2 p = gl_PointCoord - vec2(0.5);',
  '  float d = length(p);',
  '  float core = 1.0 - smoothstep(0.04, 0.2, d);',
  '  float halo = 1.0 - smoothstep(0.15, 0.48, d);',
  '  float alpha = (core * 0.68 + halo * 0.1) * vEnergy * exp(-vDepth * 0.003);',
  '  gl_FragColor = vec4(vColor * (0.28 + vEnergy), alpha);',
  '}',
].join('\n');

const finishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
  },
  vertexShader: [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}',
  ].join('\n'),
  fragmentShader: [
    'uniform sampler2D tDiffuse;',
    'uniform float uTime;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec2 centered = vUv - vec2(0.5);',
    '  float radius = dot(centered, centered);',
    '  vec2 aberration = centered * radius * 0.0014;',
    '  vec4 base = texture2D(tDiffuse, vUv);',
    '  float red = texture2D(tDiffuse, vUv + aberration).r;',
    '  float blue = texture2D(tDiffuse, vUv - aberration).b;',
    '  float vignette = 1.0 - smoothstep(0.12, 0.72, radius);',
    '  float grain = fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;',
    '  vec3 graded = vec3(red, base.g, blue);',
    '  graded *= mix(0.64, 1.0, vignette);',
    '  graded += grain * 0.004;',
    '  gl_FragColor = vec4(graded, base.a);',
    '}',
  ].join('\n'),
};

export default function CinematicNetworkCanvas({ snapshot, onSelect, selected, running }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const snapshotRef = useRef(snapshot);
  const selectedRef = useRef(selected);
  const runningRef = useRef(running);
  snapshotRef.current = snapshot;
  selectedRef.current = selected;
  runningRef.current = running;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        stencil: false,
        depth: true,
      });
    } catch {
      host.classList.add('nv-webgl-fallback');
      return;
    }

    if (!renderer.capabilities.isWebGL2) {
      renderer.dispose();
      host.classList.add('nv-webgl-fallback');
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020609);
    scene.fog = new THREE.FogExp2(0x03090d, 0.0048);
    const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 240);
    camera.position.set(-62, 14, 31);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.setClearColor(0x020609, 1);
    host.appendChild(renderer.domElement);

    const { nodes, edges, branches, layerX } = buildNetwork();
    const ambient = new THREE.HemisphereLight(0x7e9b9d, 0x071014, 0.78);
    scene.add(ambient);
    const key = new THREE.DirectionalLight(0x9bc0c1, 1.25);
    key.position.set(-18, 28, 36);
    scene.add(key);
    const rim = new THREE.PointLight(0xc18b59, 48, 85, 1.8);
    rim.position.set(43, 5, -24);
    scene.add(rim);
    const fill = new THREE.PointLight(0x4b94a4, 40, 90, 1.7);
    fill.position.set(-40, -16, 24);
    scene.add(fill);

    // Each neuron has a small faceted soma and a fine branching morphology.
    const somaGeometry = new THREE.IcosahedronGeometry(0.31, 2);
    const somaMaterial = new THREE.MeshStandardMaterial({
      color: 0x9eb9b7,
      roughness: 0.32,
      metalness: 0.22,
      emissive: 0x17373b,
      emissiveIntensity: 0.48,
    });
    const somaMesh = new THREE.InstancedMesh(somaGeometry, somaMaterial, nodes.length);
    somaMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const somaDummy = new THREE.Object3D();
    const somaColor = new THREE.Color();
    const neutralSoma = new THREE.Color(0x73979a);
    const outputSoma = new THREE.Color(0xc39a69);
    const activeSoma = new THREE.Color(0xe4e8df);
    nodes.forEach((node, index) => {
      somaDummy.position.copy(node.position);
      somaDummy.scale.setScalar(1);
      somaDummy.updateMatrix();
      somaMesh.setMatrixAt(index, somaDummy.matrix);
      somaColor.copy(node.layer === NETWORK_SIZES.length - 1 ? outputSoma : neutralSoma);
      somaMesh.setColorAt(index, somaColor);
    });
    scene.add(somaMesh);

    // Thin soma rings give each computational unit a readable silhouette.
    const somaRingGeometry = new THREE.TorusGeometry(0.43, 0.009, 4, 32);
    const somaRingMaterial = new THREE.MeshBasicMaterial({
      color: 0x789da0,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const somaRings = new THREE.InstancedMesh(somaRingGeometry, somaRingMaterial, nodes.length);
    const ringDummy = new THREE.Object3D();
    nodes.forEach((node, index) => {
      ringDummy.position.copy(node.position);
      ringDummy.rotation.set(0.35 + node.neuron * 0.013, Math.PI / 2, node.neuron * 0.21);
      ringDummy.scale.setScalar(0.85 + (node.neuron % 4) * 0.06);
      ringDummy.updateMatrix();
      somaRings.setMatrixAt(index, ringDummy.matrix);
    });
    scene.add(somaRings);

    const branchVertexCount = branches.length * BRANCH_SEGMENTS * 2;
    const branchPositions = new Float32Array(branchVertexCount * 3);
    const branchColors = new Float32Array(branchVertexCount * 3);
    const branchEnergy = new Float32Array(branchVertexCount);
    const branchMeta: BranchMeta[] = [];
    const branchBaseColor = new THREE.Color(0x54777a);
    branches.forEach((branch, index) => {
      const firstVertex = index * BRANCH_SEGMENTS * 2;
      for (let segment = 0; segment < BRANCH_SEGMENTS; segment += 1) {
        const a = branch.points[segment];
        const b = branch.points[segment + 1];
        const vertex = firstVertex + segment * 2;
        branchPositions.set([a.x, a.y, a.z, b.x, b.y, b.z], vertex * 3);
        branchColors.set(
          [branchBaseColor.r, branchBaseColor.g, branchBaseColor.b, branchBaseColor.r, branchBaseColor.g, branchBaseColor.b],
          vertex * 3,
        );
      }
      branchMeta.push({ node: branch.node, firstVertex, vertexCount: BRANCH_SEGMENTS * 2 });
    });
    const branchGeometry = new THREE.BufferGeometry();
    branchGeometry.setAttribute('position', new THREE.BufferAttribute(branchPositions, 3));
    branchGeometry.setAttribute('color', new THREE.BufferAttribute(branchColors, 3));
    branchGeometry.setAttribute('aEnergy', new THREE.BufferAttribute(branchEnergy, 1));
    const branchMaterial = new THREE.ShaderMaterial({
      vertexShader: axonVertex,
      fragmentShader: branchFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const dendrites = new THREE.LineSegments(branchGeometry, branchMaterial);
    dendrites.frustumCulled = false;
    scene.add(dendrites);

    const positive = new THREE.Color(0x73aeb2);
    const negative = new THREE.Color(0xb88a5e);
    const tubeParts: THREE.BufferGeometry[] = [];
    const edgeTubeRanges: { firstVertex: number; vertexCount: number }[] = [];
    let tubeVertexOffset = 0;
    edges.forEach((edge) => {
      const curve = new THREE.CatmullRomCurve3(edge.path);
      const tube = new THREE.TubeGeometry(curve, PATH_SEGMENTS, 0.033, 5, false);
      const vertexCount = tube.attributes.position.count;
      const colors = new Float32Array(vertexCount * 3);
      const energies = new Float32Array(vertexCount);
      const initialWeight = snapshot.weights[edge.layer]?.[edge.target]?.[edge.source] ?? 0;
      const initialColor = initialWeight >= 0 ? positive : negative;
      for (let vertex = 0; vertex < vertexCount; vertex += 1) {
        colors.set([initialColor.r, initialColor.g, initialColor.b], vertex * 3);
      }
      tube.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      tube.setAttribute('aEnergy', new THREE.BufferAttribute(energies, 1));
      tubeParts.push(tube);
      edgeTubeRanges.push({ firstVertex: tubeVertexOffset, vertexCount });
      tubeVertexOffset += vertexCount;
    });
    const axonGeometry = mergeGeometries(tubeParts, false);
    tubeParts.forEach((geometry) => geometry.dispose());
    if (!axonGeometry) throw new Error('Unable to merge the neural axon geometry');
    const axonMaterial = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: axonTubeVertex,
      fragmentShader: axonTubeFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const axons = new THREE.Mesh(axonGeometry, axonMaterial);
    axons.frustumCulled = false;
    scene.add(axons);

    // Overview shows the strongest three real inputs per target neuron.
    // Selecting a neuron expands its complete incoming and outgoing connectivity.
    const edgesByTarget = new Map<string, number[]>();
    edges.forEach((edge, index) => {
      const key = edge.layer + ':' + edge.target;
      const list = edgesByTarget.get(key) ?? [];
      list.push(index);
      edgesByTarget.set(key, list);
    });
    const overviewVisible = new Uint8Array(edges.length);
    const refreshOverview = (data: NetworkSnapshot) => {
      overviewVisible.fill(0);
      edgesByTarget.forEach((indices) => {
        const strongest = [...indices].sort((a, b) => {
          const edgeA = edges[a];
          const edgeB = edges[b];
          const wa = Math.abs(data.weights[edgeA.layer]?.[edgeA.target]?.[edgeA.source] ?? 0);
          const wb = Math.abs(data.weights[edgeB.layer]?.[edgeB.target]?.[edgeB.source] ?? 0);
          return wb - wa;
        });
        strongest.slice(0, 3).forEach((index) => { overviewVisible[index] = 1; });
      });
    };
    refreshOverview(snapshot);

    // Forward pulses exist only where the live activation × weight product is meaningful.
    const signalPositions = new Float32Array(edges.length * 3);
    const signalColors = new Float32Array(edges.length * 3);
    const signalEnergy = new Float32Array(edges.length);
    const signalSizes = new Float32Array(edges.length).fill(1.5);
    const gradientPositions = new Float32Array(edges.length * 3);
    const gradientColors = new Float32Array(edges.length * 3);
    const gradientEnergy = new Float32Array(edges.length);
    const gradientSizes = new Float32Array(edges.length).fill(1.5);
    const gradientColor = new THREE.Color(0xd0a06b);
    edges.forEach((edge, index) => {
      const mid = edge.path[Math.floor(PATH_SEGMENTS / 2)];
      signalPositions.set([mid.x, mid.y, mid.z], index * 3);
      gradientPositions.set([mid.x, mid.y, mid.z], index * 3);
      signalColors.set([positive.r, positive.g, positive.b], index * 3);
      gradientColors.set([gradientColor.r, gradientColor.g, gradientColor.b], index * 3);
    });

    const signalGeometry = new THREE.BufferGeometry();
    signalGeometry.setAttribute('position', new THREE.BufferAttribute(signalPositions, 3));
    signalGeometry.setAttribute('color', new THREE.BufferAttribute(signalColors, 3));
    signalGeometry.setAttribute('aEnergy', new THREE.BufferAttribute(signalEnergy, 1));
    signalGeometry.setAttribute('aSize', new THREE.BufferAttribute(signalSizes, 1));
    const signalMaterial = new THREE.ShaderMaterial({
      vertexShader: pointVertex,
      fragmentShader: signalFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const forwardPulses = new THREE.Points(signalGeometry, signalMaterial);
    forwardPulses.frustumCulled = false;
    scene.add(forwardPulses);

    const gradientGeometry = new THREE.BufferGeometry();
    gradientGeometry.setAttribute('position', new THREE.BufferAttribute(gradientPositions, 3));
    gradientGeometry.setAttribute('color', new THREE.BufferAttribute(gradientColors, 3));
    gradientGeometry.setAttribute('aEnergy', new THREE.BufferAttribute(gradientEnergy, 1));
    gradientGeometry.setAttribute('aSize', new THREE.BufferAttribute(gradientSizes, 1));
    const gradientMaterial = new THREE.ShaderMaterial({
      vertexShader: pointVertex,
      fragmentShader: signalFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const backwardPulses = new THREE.Points(gradientGeometry, gradientMaterial);
    backwardPulses.frustumCulled = false;
    scene.add(backwardPulses);

    // Sparse environmental particulate gives scale without obscuring the topology.
    const dustCount = 1850;
    const dustPositions = new Float32Array(dustCount * 3);
    let dustSeed = 7331;
    const dustRandom = () => {
      dustSeed = (dustSeed * 1664525 + 1013904223) >>> 0;
      return dustSeed / 4294967296;
    };
    for (let index = 0; index < dustCount; index += 1) {
      dustPositions[index * 3] = (dustRandom() - 0.5) * 132;
      dustPositions[index * 3 + 1] = (dustRandom() - 0.5) * 42;
      dustPositions[index * 3 + 2] = (dustRandom() - 0.5) * 66;
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMaterial = new THREE.PointsMaterial({
      color: 0x82989a,
      size: 0.026,
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
      sizeAttenuation: true,
      blending: THREE.NormalBlending,
    });
    const dust = new THREE.Points(dustGeometry, dustMaterial);
    dust.frustumCulled = false;
    scene.add(dust);

    // Each hidden layer is framed by a quiet field boundary, not a glowing UI ring.
    const layerRings: THREE.Mesh[] = [];
    for (let layer = 1; layer < layerX.length - 1; layer += 1) {
      [10.1, 11.2].forEach((radius, ringIndex) => {
        const geometry = new THREE.TorusGeometry(radius, ringIndex === 0 ? 0.012 : 0.006, 4, 220);
        const material = new THREE.MeshBasicMaterial({
          color: ringIndex === 0 ? 0x527477 : 0x334e53,
          transparent: true,
          opacity: ringIndex === 0 ? 0.15 : 0.075,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(geometry, material);
        ring.rotation.y = Math.PI / 2;
        ring.rotation.z = (layer % 2 ? 1 : -1) * 0.12;
        ring.position.x = layerX[layer];
        scene.add(ring);
        layerRings.push(ring);
      });
    }

    // Filmic post: high threshold and low bloom prevent bright structures merging into a white mass.
    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.24, 0.22, 0.82);
    composer.addPass(bloom);
    const film = new ShaderPass(finishShader);
    composer.addPass(film);
    composer.addPass(new OutputPass());

    const controls = new FlyControls(camera, renderer.domElement);
    controls.movementSpeed = 17;
    controls.rollSpeed = 0.055;
    controls.dragToLook = true;
    controls.autoForward = false;
    controls.enabled = false;

    const introPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-67, 16, 28),
      new THREE.Vector3(-54, 8, 18),
      new THREE.Vector3(-39, 1, 13),
      new THREE.Vector3(-20, -3, 15),
      new THREE.Vector3(0, 4, 14),
      new THREE.Vector3(22, -2, 17),
      new THREE.Vector3(42, 9, 24),
      new THREE.Vector3(0, 11, 51),
    ]);
    const lookPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-52, 0, 0),
      new THREE.Vector3(-40, 0, 0),
      new THREE.Vector3(-21, 0, 0),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(20, 0, 0),
      new THREE.Vector3(38, 0, 0),
      new THREE.Vector3(0, 0, 0),
    ]);
    const introStart = performance.now();
    const introDuration = 14200;
    let introPlaying = true;
    let focusTarget: THREE.Vector3 | null = null;
    let focusPosition: THREE.Vector3 | null = null;
    let pointerDown: { x: number; y: number } | null = null;
    const clock = new THREE.Clock();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    raycaster.params.Mesh = { threshold: 0.12 };

    const releaseIntro = () => {
      if (!introPlaying) return;
      introPlaying = false;
      controls.enabled = true;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (['w', 'a', 's', 'd', 'r', 'f', 'q', 'e', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key.toLowerCase())) {
        releaseIntro();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      pointerDown = { x: event.clientX, y: event.clientY };
      if (introPlaying) releaseIntro();
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!pointerDown) return;
      const moved = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
      pointerDown = null;
      if (moved > 5) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObject(somaMesh)[0];
      if (hit?.instanceId === undefined) return;
      const node = nodes[hit.instanceId];
      if (!node) return;

      onSelect(node.layer, node.neuron);
      focusTarget = node.position.clone();
      const direction = camera.position.clone().sub(node.position).normalize();
      focusPosition = node.position.clone().addScaledVector(direction, 5.4);
      controls.enabled = false;
    };

    const onWheel = (event: WheelEvent) => {
      releaseIntro();
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      camera.position.addScaledVector(forward, -event.deltaY * 0.012);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    const observer = new ResizeObserver(() => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      composer.setSize(width, height);
    });
    observer.observe(host);

    const lineColor = new THREE.Color();
    const signalPosition = new THREE.Vector3();
    const gradientPosition = new THREE.Vector3();
    let raf = 0;
    let lastSnapshot: NetworkSnapshot | null = null;
    let lastSelection: string | null = null;

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);

      if (introPlaying) {
        const raw = Math.min(1, Math.max(0, (now - introStart) / introDuration));
        const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
        camera.position.copy(introPath.getPoint(eased));
        const targetT = Math.min(0.999, eased);
        camera.lookAt(lookPath.getPoint(targetT));
        if (raw >= 1) {
          introPlaying = false;
          controls.enabled = true;
        }
      } else if (focusTarget && focusPosition) {
        camera.position.lerp(focusPosition, 0.085);
        camera.lookAt(focusTarget);
        if (camera.position.distanceToSquared(focusPosition) < 0.006) {
          camera.position.copy(focusPosition);
          controls.enabled = true;
          focusTarget = null;
          focusPosition = null;
        }
      } else {
        controls.update(delta);
      }

      const data = snapshotRef.current;
      const activeSelection = selectedRef.current;
      const isTraining = runningRef.current;
      if (data !== lastSnapshot || activeSelection !== lastSelection) {
        refreshOverview(data);
        lastSnapshot = data;
        lastSelection = activeSelection;
      }
      const somaColorAttribute = somaMesh.instanceColor;
      const somaMatrixAttribute = somaMesh.instanceMatrix;
      const energyAttribute = axonGeometry.getAttribute('aEnergy') as THREE.BufferAttribute;
      const colorAttribute = axonGeometry.getAttribute('color') as THREE.BufferAttribute;
      const branchEnergyAttribute = branchGeometry.getAttribute('aEnergy') as THREE.BufferAttribute;
      const signalPositionAttribute = signalGeometry.getAttribute('position') as THREE.BufferAttribute;
      const signalEnergyAttribute = signalGeometry.getAttribute('aEnergy') as THREE.BufferAttribute;
      const signalColorAttribute = signalGeometry.getAttribute('color') as THREE.BufferAttribute;
      const gradientPositionAttribute = gradientGeometry.getAttribute('position') as THREE.BufferAttribute;
      const gradientEnergyAttribute = gradientGeometry.getAttribute('aEnergy') as THREE.BufferAttribute;

      nodes.forEach((node, index) => {
        const raw = data.activations[node.layer]?.[node.neuron] ?? 0;
        const activation = node.layer === 0 || node.layer === NETWORK_SIZES.length - 1 ? raw : (raw + 1) * 0.5;
        const normalized = Math.max(0, Math.min(1, activation));
        const selectedNode = activeSelection === (node.layer + ':' + node.neuron);
        const base = node.layer === NETWORK_SIZES.length - 1 ? outputSoma : neutralSoma;
        somaColor.copy(base).lerp(activeSoma, normalized * 0.48 + (selectedNode ? 0.25 : 0));
        if (somaColorAttribute) somaMesh.setColorAt(index, somaColor);
        const pulse = 1 + normalized * 0.13 + (selectedNode ? 0.22 : 0);
        somaDummy.position.copy(node.position);
        somaDummy.scale.setScalar(pulse);
        somaDummy.updateMatrix();
        somaMesh.setMatrixAt(index, somaDummy.matrix);
      });
      somaMatrixAttribute.needsUpdate = true;
      if (somaColorAttribute) somaColorAttribute.needsUpdate = true;

      branchMeta.forEach((branch) => {
        const node = nodes[branch.node];
        const raw = data.activations[node.layer]?.[node.neuron] ?? 0;
        const activation = node.layer === 0 || node.layer === NETWORK_SIZES.length - 1 ? raw : (raw + 1) * 0.5;
        const isFocused = activeSelection === (node.layer + ':' + node.neuron);
        const intensity = isFocused ? Math.max(0, Math.min(1, activation)) : 0;
        for (let vertex = branch.firstVertex; vertex < branch.firstVertex + branch.vertexCount; vertex += 1) {
          branchEnergyAttribute.setX(vertex, intensity);
        }
      });

      edges.forEach((edge, index) => {
        const weight = data.weights[edge.layer]?.[edge.target]?.[edge.source] ?? 0;
        const sourceActivation = data.activations[edge.layer]?.[edge.source] ?? 0;
        const forwardStrength = Math.min(1, Math.abs(weight * sourceActivation) * 3.2);
        const isConnectedToSelection =
          activeSelection === ((edge.layer + 1) + ':' + edge.target) ||
          activeSelection === (edge.layer + ':' + edge.source);
        const isVisiblePath = overviewVisible[index] === 1 || isConnectedToSelection;
        const displayEnergy = isVisiblePath
          ? Math.min(1, 0.16 + Math.abs(weight) * 0.42 + sourceActivation * 0.3 + (isConnectedToSelection ? 0.24 : 0))
          : 0;
        lineColor.copy(weight >= 0 ? positive : negative);
        const range = edgeTubeRanges[index];
        for (let vertex = range.firstVertex; vertex < range.firstVertex + range.vertexCount; vertex += 1) {
          colorAttribute.setXYZ(vertex, lineColor.r, lineColor.g, lineColor.b);
          energyAttribute.setX(vertex, displayEnergy);
        }

        const progress = (now * 0.00012 + edge.phase) % 1;
        const scaled = progress * PATH_SEGMENTS;
        const segment = Math.min(PATH_SEGMENTS - 1, Math.floor(scaled));
        const local = scaled - segment;
        signalPosition.copy(edge.path[segment]).lerp(edge.path[segment + 1], local);
        signalPositionAttribute.setXYZ(index, signalPosition.x, signalPosition.y, signalPosition.z);
        signalColorAttribute.setXYZ(index, lineColor.r, lineColor.g, lineColor.b);
        signalEnergyAttribute.setX(index, forwardStrength > 0.055 ? forwardStrength : 0);

        const gradient = data.weightGradients[edge.layer]?.[edge.target]?.[edge.source] ?? 0;
        const backProgress = 1 - progress;
        const backScaled = backProgress * PATH_SEGMENTS;
        const backSegment = Math.min(PATH_SEGMENTS - 1, Math.floor(backScaled));
        const backLocal = backScaled - backSegment;
        gradientPosition.copy(edge.path[backSegment]).lerp(edge.path[backSegment + 1], backLocal);
        gradientPositionAttribute.setXYZ(index, gradientPosition.x, gradientPosition.y, gradientPosition.z);
        const gradientStrength = isTraining && isVisiblePath ? Math.min(1, Math.abs(gradient) * 28) : 0;
        gradientEnergyAttribute.setX(index, gradientStrength > 0.06 ? gradientStrength : 0);
      });

      branchEnergyAttribute.needsUpdate = true;
      colorAttribute.needsUpdate = true;
      energyAttribute.needsUpdate = true;
      signalPositionAttribute.needsUpdate = true;
      signalColorAttribute.needsUpdate = true;
      signalEnergyAttribute.needsUpdate = true;
      gradientPositionAttribute.needsUpdate = true;
      gradientEnergyAttribute.needsUpdate = true;
      film.uniforms.uTime.value = now * 0.001;
      axonMaterial.uniforms.uTime.value = now * 0.001;
      dust.rotation.y = now * 0.0000015;
      composer.render();
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      somaGeometry.dispose();
      somaMaterial.dispose();
      somaMesh.dispose();
      somaRingGeometry.dispose();
      somaRingMaterial.dispose();
      somaRings.dispose();
      branchGeometry.dispose();
      branchMaterial.dispose();
      axonGeometry.dispose();
      axonMaterial.dispose();
      signalGeometry.dispose();
      signalMaterial.dispose();
      gradientGeometry.dispose();
      gradientMaterial.dispose();
      dustGeometry.dispose();
      dustMaterial.dispose();
      layerRings.forEach((ring) => {
        ring.geometry.dispose();
        (ring.material as THREE.Material).dispose();
      });
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, [onSelect]);

  return (
    <div
      className="nv-cinematic-stage"
      ref={hostRef}
      aria-label="Interactive WebGL neural environment. The camera flies through the network. Use W A S D to move, drag the mouse to look, R and F to move vertically, scroll to fly, and click a neuron to inspect it."
    />
  );
}
