import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { FlyControls } from 'three/addons/controls/FlyControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { NETWORK_SIZES, type NetworkSnapshot } from '../engine/mlp';

type Props = {
  snapshot: NetworkSnapshot;
  onSelect: (layer: number, neuron: number) => void;
  selected: string | null;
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

const PATH_SEGMENTS = 7;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function buildNetwork() {
  const sizes = [...NETWORK_SIZES];
  const nodes: NodeMeta[] = [];
  const offsets: number[] = [];
  const layerX = sizes.map((_, index) => (index - (sizes.length - 1) / 2) * 11.5);

  sizes.forEach((size, layer) => {
    offsets[layer] = nodes.length;
    for (let neuron = 0; neuron < size; neuron += 1) {
      let y = 0;
      let z = 0;
      let xDrift = 0;
      if (layer === 0) {
        y = neuron === 0 ? -0.85 : 0.85;
        z = neuron === 0 ? -0.35 : 0.35;
      } else if (layer === sizes.length - 1) {
        y = 0;
        z = 0;
      } else {
        const radius = 0.55 + 4.7 * Math.sqrt((neuron + 0.5) / size);
        const angle = neuron * GOLDEN_ANGLE + layer * 0.37;
        y = Math.cos(angle) * radius;
        z = Math.sin(angle) * radius * 0.88;
        xDrift = Math.sin(neuron * 1.71 + layer * 0.93) * 0.42;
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
        const offset = new THREE.Vector3(
          Math.sin((source + 1) * 0.73 + target * 0.19 + layer) * 0.55,
          Math.sin(source * 1.13 + target * 0.31) * 1.05,
          Math.cos(source * 0.37 - target * 0.91) * 1.05,
        );
        const curve = new THREE.CatmullRomCurve3([
          start.clone(),
          start.clone().lerp(end, 0.31).add(offset),
          start.clone().lerp(end, 0.69).add(offset),
          end.clone(),
        ]);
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
  return { nodes, edges, layerX };
}

const lineVertexShader = [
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

const lineFragmentShader = [
  'uniform float uTime;',
  'varying vec3 vColor;',
  'varying float vEnergy;',
  'varying float vDepth;',
  'void main() {',
  '  float haze = exp(-vDepth * 0.012);',
  '  float shimmer = 0.88 + 0.12 * sin(uTime * 1.3 + vDepth * 0.27);',
  '  float strength = (0.12 + vEnergy * 1.22) * haze * shimmer;',
  '  float alpha = clamp((0.035 + vEnergy * 0.34) * haze, 0.0, 0.5);',
  '  gl_FragColor = vec4(vColor * strength, alpha);',
  '}',
].join('\n');

const pointVertexShader = [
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
  '  gl_PointSize = clamp(aSize * (82.0 / max(1.0, vDepth)), 1.0, 24.0);',
  '  gl_Position = projectionMatrix * mvPosition;',
  '}',
].join('\n');

const nodeFragmentShader = [
  'varying vec3 vColor;',
  'varying float vEnergy;',
  'varying float vDepth;',
  'void main() {',
  '  vec2 p = gl_PointCoord - vec2(0.5);',
  '  float d = length(p);',
  '  float core = 1.0 - smoothstep(0.025, 0.12, d);',
  '  float corona = 1.0 - smoothstep(0.08, 0.49, d);',
  '  float depthFade = exp(-vDepth * 0.004);',
  '  float alpha = (core + corona * (0.12 + vEnergy * 0.2)) * depthFade;',
  '  if (alpha < 0.012) discard;',
  '  gl_FragColor = vec4(vColor * (0.55 + vEnergy * 1.15), alpha);',
  '}',
].join('\n');

const signalFragmentShader = [
  'varying vec3 vColor;',
  'varying float vEnergy;',
  'varying float vDepth;',
  'void main() {',
  '  vec2 p = gl_PointCoord - vec2(0.5);',
  '  float d = length(p);',
  '  float core = 1.0 - smoothstep(0.0, 0.17, d);',
  '  float halo = 1.0 - smoothstep(0.08, 0.5, d);',
  '  float alpha = (core + halo * 0.3) * exp(-vDepth * 0.005) * (0.2 + vEnergy);',
  '  if (alpha < 0.01) discard;',
  '  gl_FragColor = vec4(vColor * (0.3 + vEnergy * 1.8), alpha);',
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
    '  vec4 color = texture2D(tDiffuse, vUv);',
    '  vec2 centered = vUv - vec2(0.5);',
    '  float vignette = 1.0 - smoothstep(0.22, 0.79, length(centered));',
    '  float noise = fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;',
    '  color.rgb *= mix(0.58, 1.0, vignette);',
    '  color.rgb += noise * 0.012;',
    '  gl_FragColor = color;',
    '}',
  ].join('\n'),
};

export default function CinematicNetworkCanvas({ snapshot, onSelect, selected }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const snapshotRef = useRef(snapshot);
  const selectedRef = useRef(selected);
  snapshotRef.current = snapshot;
  selectedRef.current = selected;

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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020509);
    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 180);
    camera.position.set(-34, 10, 28);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.45));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x020509, 1);
    host.appendChild(renderer.domElement);

    const { nodes, edges, layerX } = buildNetwork();
    const nodePositions = new Float32Array(nodes.length * 3);
    const nodeColors = new Float32Array(nodes.length * 3);
    const nodeEnergy = new Float32Array(nodes.length);
    const nodeSizes = new Float32Array(nodes.length);
    const coldCore = new THREE.Color(0x648794);
    const warmCore = new THREE.Color(0xd1ad7d);
    const activeCore = new THREE.Color(0xe7eee7);

    nodes.forEach((node, index) => {
      nodePositions.set([node.position.x, node.position.y, node.position.z], index * 3);
      const base = node.layer === NETWORK_SIZES.length - 1 ? warmCore : coldCore;
      nodeColors.set([base.r, base.g, base.b], index * 3);
      nodeEnergy[index] = 0;
      nodeSizes[index] = node.layer === 0 || node.layer === NETWORK_SIZES.length - 1 ? 6.3 : 4.3;
    });

    const nodeGeometry = new THREE.BufferGeometry();
    nodeGeometry.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3));
    nodeGeometry.setAttribute('color', new THREE.BufferAttribute(nodeColors, 3));
    nodeGeometry.setAttribute('aEnergy', new THREE.BufferAttribute(nodeEnergy, 1));
    nodeGeometry.setAttribute('aSize', new THREE.BufferAttribute(nodeSizes, 1));
    const nodeMaterial = new THREE.ShaderMaterial({
      vertexShader: pointVertexShader,
      fragmentShader: nodeFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const nodePoints = new THREE.Points(nodeGeometry, nodeMaterial);
    nodePoints.frustumCulled = false;
    scene.add(nodePoints);

    const lineVertexCount = edges.length * PATH_SEGMENTS * 2;
    const linePositions = new Float32Array(lineVertexCount * 3);
    const lineColors = new Float32Array(lineVertexCount * 3);
    const lineEnergy = new Float32Array(lineVertexCount);
    const positive = new THREE.Color(0x78b4c2);
    const negative = new THREE.Color(0xc49a70);
    edges.forEach((edge, edgeIndex) => {
      for (let segment = 0; segment < PATH_SEGMENTS; segment += 1) {
        const a = edge.path[segment];
        const b = edge.path[segment + 1];
        const first = (edgeIndex * PATH_SEGMENTS + segment) * 2;
        linePositions.set([a.x, a.y, a.z, b.x, b.y, b.z], first * 3);
        const color = (snapshot.weights[edge.layer]?.[edge.target]?.[edge.source] ?? 0) >= 0 ? positive : negative;
        lineColors.set([color.r, color.g, color.b, color.r, color.g, color.b], first * 3);
      }
    });
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    lineGeometry.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));
    lineGeometry.setAttribute('aEnergy', new THREE.BufferAttribute(lineEnergy, 1));
    const lineMaterial = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: lineVertexShader,
      fragmentShader: lineFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const synapses = new THREE.LineSegments(lineGeometry, lineMaterial);
    synapses.frustumCulled = false;
    scene.add(synapses);

    const signalPositions = new Float32Array(edges.length * 3);
    const signalColors = new Float32Array(edges.length * 3);
    const signalEnergy = new Float32Array(edges.length);
    const signalSizes = new Float32Array(edges.length).fill(5.2);
    edges.forEach((edge, index) => {
      const color = (snapshot.weights[edge.layer]?.[edge.target]?.[edge.source] ?? 0) >= 0 ? positive : negative;
      signalColors.set([color.r, color.g, color.b], index * 3);
      const midpoint = edge.path[Math.floor(PATH_SEGMENTS / 2)];
      signalPositions.set([midpoint.x, midpoint.y, midpoint.z], index * 3);
    });
    const signalGeometry = new THREE.BufferGeometry();
    signalGeometry.setAttribute('position', new THREE.BufferAttribute(signalPositions, 3));
    signalGeometry.setAttribute('color', new THREE.BufferAttribute(signalColors, 3));
    signalGeometry.setAttribute('aEnergy', new THREE.BufferAttribute(signalEnergy, 1));
    signalGeometry.setAttribute('aSize', new THREE.BufferAttribute(signalSizes, 1));
    const signalMaterial = new THREE.ShaderMaterial({
      vertexShader: pointVertexShader,
      fragmentShader: signalFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const signals = new THREE.Points(signalGeometry, signalMaterial);
    signals.frustumCulled = false;
    scene.add(signals);

    const dustCount = 6200;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i += 1) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 92;
      dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 30;
      dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 54;
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMaterial = new THREE.PointsMaterial({
      color: 0xa6b7b8,
      size: 0.035,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
    });
    const dust = new THREE.Points(dustGeometry, dustMaterial);
    dust.frustumCulled = false;
    scene.add(dust);

    const layerRings: THREE.Mesh[] = [];
    for (let layer = 1; layer < layerX.length - 1; layer += 1) {
      const geometry = new THREE.TorusGeometry(5.65, 0.009, 4, 240);
      const material = new THREE.MeshBasicMaterial({
        color: 0x45616a,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(geometry, material);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = layerX[layer];
      ring.renderOrder = -1;
      scene.add(ring);
      layerRings.push(ring);
    }

    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.45));
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 1.22, 0.82, 0.1);
    composer.addPass(bloom);
    const film = new ShaderPass(finishShader);
    composer.addPass(film);
    composer.addPass(new OutputPass());

    const controls = new FlyControls(camera, renderer.domElement);
    controls.movementSpeed = 10.5;
    controls.rollSpeed = 0.075;
    controls.dragToLook = true;
    controls.autoForward = false;
    controls.enabled = false;

    const introPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-36, 12, 33),
      new THREE.Vector3(-26, 5, 20),
      new THREE.Vector3(-13, 2, 15),
      new THREE.Vector3(-1, 1, 17),
      new THREE.Vector3(14, 5, 22),
      new THREE.Vector3(4, 1, 19),
    ]);
    const lookPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-17, 0, 0),
      new THREE.Vector3(-11, 0, 0),
      new THREE.Vector3(-2, 0, 0),
      new THREE.Vector3(11, 0, 0),
      new THREE.Vector3(18, 0, 0),
      new THREE.Vector3(0, 0, 0),
    ]);
    const introStart = performance.now();
    const introDuration = 11200;
    let introPlaying = true;
    let focusTarget: THREE.Vector3 | null = null;
    let focusPosition: THREE.Vector3 | null = null;
    const clock = new THREE.Clock();
    const raycaster = new THREE.Raycaster();
    raycaster.params.Points = { threshold: 0.42 };
    const pointer = new THREE.Vector2();
    let pointerDown: { x: number; y: number } | null = null;

    const releaseIntro = () => {
      if (!introPlaying) return;
      introPlaying = false;
      controls.enabled = true;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (['w', 'a', 's', 'd', 'r', 'f', 'q', 'e', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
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
      const hit = raycaster.intersectObject(nodePoints)[0];
      if (hit?.index === undefined) return;
      const node = nodes[hit.index];
      if (!node) return;
      onSelect(node.layer, node.neuron);
      const direction = camera.position.clone().sub(node.position).normalize();
      focusTarget = node.position.clone();
      focusPosition = node.position.clone().add(direction.multiplyScalar(4.4));
      controls.enabled = false;
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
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

    const nodeColor = new THREE.Color();
    const lineColor = new THREE.Color();
    let raf = 0;

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);

      if (introPlaying) {
        const raw = Math.min(1, Math.max(0, (now - introStart) / introDuration));
        const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
        camera.position.copy(introPath.getPoint(eased));
        camera.lookAt(lookPath.getPoint(eased));
        if (raw >= 1) {
          introPlaying = false;
          controls.enabled = true;
        }
      } else if (focusTarget && focusPosition) {
        camera.position.lerp(focusPosition, 0.075);
        camera.lookAt(focusTarget);
        if (camera.position.distanceToSquared(focusPosition) < 0.012) {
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
      const colorAttribute = lineGeometry.getAttribute('color') as THREE.BufferAttribute;
      const energyAttribute = lineGeometry.getAttribute('aEnergy') as THREE.BufferAttribute;
      const signalPositionAttribute = signalGeometry.getAttribute('position') as THREE.BufferAttribute;
      const signalColorAttribute = signalGeometry.getAttribute('color') as THREE.BufferAttribute;
      const signalEnergyAttribute = signalGeometry.getAttribute('aEnergy') as THREE.BufferAttribute;
      const nodeColorAttribute = nodeGeometry.getAttribute('color') as THREE.BufferAttribute;
      const nodeEnergyAttribute = nodeGeometry.getAttribute('aEnergy') as THREE.BufferAttribute;
      const nodeSizeAttribute = nodeGeometry.getAttribute('aSize') as THREE.BufferAttribute;

      nodes.forEach((node, index) => {
        const rawActivation = data.activations[node.layer]?.[node.neuron] ?? 0;
        const activation = node.layer === 0 || node.layer === NETWORK_SIZES.length - 1
          ? rawActivation
          : (rawActivation + 1) * 0.5;
        const isSelected = activeSelection === (node.layer + ':' + node.neuron);
        const base = node.layer === NETWORK_SIZES.length - 1 ? warmCore : coldCore;
        nodeColor.copy(base).lerp(activeCore, Math.max(0, Math.min(1, activation)) * 0.72 + (isSelected ? 0.25 : 0));
        nodeColorAttribute.setXYZ(index, nodeColor.r, nodeColor.g, nodeColor.b);
        nodeEnergyAttribute.setX(index, Math.max(0, Math.min(1, activation)));
        nodeSizeAttribute.setX(index, (node.layer === 0 || node.layer === NETWORK_SIZES.length - 1 ? 6.3 : 4.3) + Math.max(0, activation) * 1.25 + (isSelected ? 2.0 : 0));
      });

      edges.forEach((edge, index) => {
        const weight = data.weights[edge.layer]?.[edge.target]?.[edge.source] ?? 0;
        const sourceActivation = Math.abs(data.activations[edge.layer]?.[edge.source] ?? 0);
        const targetSelected = activeSelection === ((edge.layer + 1) + ':' + edge.target);
        const sourceSelected = activeSelection === (edge.layer + ':' + edge.source);
        const selectedBoost = targetSelected || sourceSelected ? 0.35 : 0;
        const energy = Math.min(1, Math.abs(weight) * (0.18 + sourceActivation) * 0.9 + selectedBoost);
        lineColor.copy(weight >= 0 ? positive : negative);
        const firstVertex = index * PATH_SEGMENTS * 2;
        for (let vertex = 0; vertex < PATH_SEGMENTS * 2; vertex += 1) {
          colorAttribute.setXYZ(firstVertex + vertex, lineColor.r, lineColor.g, lineColor.b);
          energyAttribute.setX(firstVertex + vertex, energy);
        }

        const progress = (now * 0.000105 + edge.phase) % 1;
        const scaled = progress * PATH_SEGMENTS;
        const segment = Math.min(PATH_SEGMENTS - 1, Math.floor(scaled));
        const local = scaled - segment;
        const signalPosition = edge.path[segment].clone().lerp(edge.path[segment + 1], local);
        signalPositionAttribute.setXYZ(index, signalPosition.x, signalPosition.y, signalPosition.z);
        signalColorAttribute.setXYZ(index, lineColor.r, lineColor.g, lineColor.b);
        signalEnergyAttribute.setX(index, energy);
      });

      nodeColorAttribute.needsUpdate = true;
      nodeEnergyAttribute.needsUpdate = true;
      nodeSizeAttribute.needsUpdate = true;
      colorAttribute.needsUpdate = true;
      energyAttribute.needsUpdate = true;
      signalPositionAttribute.needsUpdate = true;
      signalColorAttribute.needsUpdate = true;
      signalEnergyAttribute.needsUpdate = true;
      lineMaterial.uniforms.uTime.value = now * 0.001;
      film.uniforms.uTime.value = now * 0.001;
      dust.rotation.y = now * 0.000003;
      composer.render();
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      nodeGeometry.dispose();
      nodeMaterial.dispose();
      lineGeometry.dispose();
      lineMaterial.dispose();
      signalGeometry.dispose();
      signalMaterial.dispose();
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
      aria-label="Cinematic interactive neural network. The camera flies through the live network. Use W A S D to move, drag the mouse to look, R and F to move vertically, and click a neuron to inspect it."
    />
  );
}
