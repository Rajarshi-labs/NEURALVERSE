import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { NetworkSnapshot } from '../engine/mlp';

type Props = { snapshot: NetworkSnapshot; onSelect: (layer: number, neuron: number) => void; selected: string | null };
type NodeMeta = { layer: number; neuron: number; position: THREE.Vector3 };
type EdgeMeta = { from: number; to: number; layer: number; source: number; target: number };

const layerSizes = [2, 8, 8, 1];
const layerLabels = ['INPUT', 'HIDDEN 01', 'HIDDEN 02', 'OUTPUT'];

function buildNetwork() {
  const nodes: NodeMeta[] = [];
  layerSizes.forEach((size, layer) => {
    for (let neuron = 0; neuron < size; neuron += 1) {
      const y = size === 1 ? 0 : ((size - 1) / 2 - neuron) * (size > 4 ? 0.57 : 1.15);
      nodes.push({
        layer,
        neuron,
        position: new THREE.Vector3((layer - 1.5) * 3.15, y, Math.sin(neuron * 1.7 + layer) * 0.12),
      });
    }
  });

  const edges: EdgeMeta[] = [];
  let offset = 0;
  for (let layer = 0; layer < layerSizes.length - 1; layer += 1) {
    for (let target = 0; target < layerSizes[layer + 1]; target += 1) {
      for (let source = 0; source < layerSizes[layer]; source += 1) {
        edges.push({ from: offset + source, to: offset + layerSizes[layer] + target, layer, source, target });
      }
    }
    offset += layerSizes[layer];
  }
  return { nodes, edges };
}

export default function NeuralNetworkCanvas({ snapshot, onSelect, selected }: Props) {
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
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      host.classList.add('webgl-fallback');
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 120);
    camera.position.set(0, 0.35, 15.5);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0x050811, 0);
    host.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0x789bd2, 1.15));
    const key = new THREE.PointLight(0x70baff, 55, 34);
    key.position.set(-3, 4, 7);
    scene.add(key);
    const violet = new THREE.PointLight(0x9d68ff, 38, 32);
    violet.position.set(4, -3, 5);
    scene.add(violet);

    const { nodes, edges } = buildNetwork();
    const sphere = new THREE.SphereGeometry(0.18, 28, 28);
    const nodeMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.2, metalness: 0.16, emissive: 0x173c70, emissiveIntensity: 1.2,
    });
    const nodeMesh = new THREE.InstancedMesh(sphere, nodeMaterial, nodes.length);
    nodeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const nodeDummy = new THREE.Object3D();
    const baseNodeColors = [
      new THREE.Color(0x65c8ff),
      new THREE.Color(0x8e91ff),
      new THREE.Color(0xa27aff),
      new THREE.Color(0xffa17f),
    ];
    const white = new THREE.Color(0xf4fbff);
    const nodeColor = new THREE.Color();
    nodes.forEach((node, index) => {
      nodeDummy.position.copy(node.position);
      nodeDummy.scale.setScalar(1);
      nodeDummy.updateMatrix();
      nodeMesh.setMatrixAt(index, nodeDummy.matrix);
      nodeMesh.setColorAt(index, baseNodeColors[node.layer]);
    });
    scene.add(nodeMesh);

    const linePositions = new Float32Array(edges.length * 6);
    const lineColors = new Float32Array(edges.length * 6);
    edges.forEach((edge, index) => {
      const a = nodes[edge.from].position;
      const b = nodes[edge.to].position;
      linePositions.set([a.x, a.y, a.z, b.x, b.y, b.z], index * 6);
    });
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    lineGeometry.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));
    const lineMaterial = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.76, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const lineMesh = new THREE.LineSegments(lineGeometry, lineMaterial);
    lineMesh.renderOrder = 1;
    scene.add(lineMesh);

    // One travelling signal marker per connection. Its brightness is derived from
    // source activation × the live connection weight, not from random animation.
    const flowGeometry = new THREE.SphereGeometry(0.075, 10, 10);
    const flowMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const flowMesh = new THREE.InstancedMesh(flowGeometry, flowMaterial, edges.length);
    flowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    flowMesh.renderOrder = 2;
    const flowDummy = new THREE.Object3D();
    const positive = new THREE.Color(0x63cfff);
    const negative = new THREE.Color(0xd38bff);
    const flowColor = new THREE.Color();
    edges.forEach((edge, index) => {
      const from = nodes[edge.from].position;
      const to = nodes[edge.to].position;
      flowDummy.position.copy(from).lerp(to, 0.5);
      flowDummy.scale.setScalar(0.001);
      flowDummy.updateMatrix();
      flowMesh.setMatrixAt(index, flowDummy.matrix);
      flowMesh.setColorAt(index, positive);
    });
    scene.add(flowMesh);

    const ringGeometry = new THREE.TorusGeometry(6.8, 0.006, 4, 220);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x385d91, transparent: true, opacity: 0.2 });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = Math.PI / 2.1;
    ring.position.z = -1.7;
    scene.add(ring);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = true;
    controls.panSpeed = 0.72;
    controls.minDistance = 2.2;
    controls.maxDistance = 36;
    controls.autoRotate = false;
    controls.target.set(0, 0, 0);

    const raycaster = new THREE.Raycaster();
    raycaster.params.Mesh = { threshold: 0.08 };
    const pointer = new THREE.Vector2();
    let pointerDown: { x: number; y: number } | null = null;
    let focusTarget: THREE.Vector3 | null = null;
    let focusCamera: THREE.Vector3 | null = null;

    const handlePointerDown = (event: PointerEvent) => {
      pointerDown = { x: event.clientX, y: event.clientY };
    };
    const handlePointerUp = (event: PointerEvent) => {
      if (!pointerDown) return;
      const moved = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
      pointerDown = null;
      if (moved > 5) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObject(nodeMesh)[0];
      if (hit?.instanceId === undefined) return;

      const node = nodes[hit.instanceId];
      onSelect(node.layer, node.neuron);
      focusTarget = node.position.clone();
      const viewDirection = camera.position.clone().sub(node.position).normalize();
      focusCamera = node.position.clone().add(viewDirection.multiplyScalar(5.1));
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const observer = new ResizeObserver(() => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    });
    observer.observe(host);

    const positiveLine = new THREE.Color(0x5cc6ff);
    const negativeLine = new THREE.Color(0xd181ff);
    const lineColor = new THREE.Color();
    let raf = 0;

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      if (focusTarget && focusCamera) {
        controls.target.lerp(focusTarget, 0.105);
        camera.position.lerp(focusCamera, 0.105);
        if (controls.target.distanceToSquared(focusTarget) < 0.0008 && camera.position.distanceToSquared(focusCamera) < 0.002) {
          controls.target.copy(focusTarget);
          camera.position.copy(focusCamera);
          focusTarget = null;
          focusCamera = null;
        }
      }
      controls.update();

      const data = snapshotRef.current;
      const activeSelection = selectedRef.current;
      nodes.forEach((node, index) => {
        const activation = data.activations[node.layer]?.[node.neuron] ?? 0;
        const id = `${node.layer}:${node.neuron}`;
        const isSelected = activeSelection === id;
        const pulse = 0.97 + 0.035 * Math.sin(now * 0.0018 + index * 0.71);
        const scale = (0.82 + activation * 0.7) * pulse * (isSelected ? 1.55 : 1);
        nodeDummy.position.copy(node.position);
        nodeDummy.scale.setScalar(scale);
        nodeDummy.updateMatrix();
        nodeMesh.setMatrixAt(index, nodeDummy.matrix);
        nodeColor.copy(baseNodeColors[node.layer]).lerp(white, Math.max(0, Math.min(1, activation)) * 0.68 + (isSelected ? 0.28 : 0));
        nodeMesh.setColorAt(index, nodeColor);
      });
      nodeMesh.instanceMatrix.needsUpdate = true;
      if (nodeMesh.instanceColor) nodeMesh.instanceColor.needsUpdate = true;

      edges.forEach((edge, index) => {
        const weight = data.weights[edge.layer]?.[edge.target]?.[edge.source] ?? 0;
        const sourceActivation = data.activations[edge.layer]?.[edge.source] ?? 0;
        const magnitude = Math.min(1, Math.abs(weight) / 2.3);
        const targetId = `${edge.layer + 1}:${edge.target}`;
        const sourceId = `${edge.layer}:${edge.source}`;
        const isSelected = activeSelection === targetId || activeSelection === sourceId;
        lineColor.copy(weight >= 0 ? positiveLine : negativeLine);
        lineColor.multiplyScalar(0.035 + magnitude * 0.48 + sourceActivation * 0.12 + (isSelected ? 0.55 : 0));
        const colorOffset = index * 6;
        lineColors[colorOffset] = lineColor.r;
        lineColors[colorOffset + 1] = lineColor.g;
        lineColors[colorOffset + 2] = lineColor.b;
        lineColors[colorOffset + 3] = lineColor.r;
        lineColors[colorOffset + 4] = lineColor.g;
        lineColors[colorOffset + 5] = lineColor.b;

        const targetPosition = nodes[edge.to].position;
        const sourcePosition = nodes[edge.from].position;
        const signal = Math.min(1, Math.abs(sourceActivation * weight));
        const progress = (now * 0.00023 + index * 0.137) % 1;
        flowDummy.position.copy(sourcePosition).lerp(targetPosition, progress);
        const markerScale = signal < 0.012 ? 0.001 : 0.15 + signal * 0.68;
        flowDummy.scale.setScalar(markerScale);
        flowDummy.updateMatrix();
        flowMesh.setMatrixAt(index, flowDummy.matrix);
        flowColor.copy(weight >= 0 ? positive : negative).multiplyScalar(0.12 + signal * 1.25);
        flowMesh.setColorAt(index, flowColor);
      });
      (lineGeometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      flowMesh.instanceMatrix.needsUpdate = true;
      if (flowMesh.instanceColor) flowMesh.instanceColor.needsUpdate = true;
      ring.rotation.z = Math.sin(now * 0.00012) * 0.025;
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      sphere.dispose();
      nodeMaterial.dispose();
      nodeMesh.dispose();
      lineGeometry.dispose();
      lineMaterial.dispose();
      flowGeometry.dispose();
      flowMaterial.dispose();
      flowMesh.dispose();
      ringGeometry.dispose();
      ringMaterial.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, [onSelect]);

  return (
    <div className="network-stage" ref={hostRef} aria-label="Interactive 3D neural network. Drag to orbit, right-drag to pan, scroll to move closer, click a neuron to inspect it.">
      <div className="network-axis axis-x" />
      <div className="network-axis axis-y" />
      <div className="layer-labels">{layerLabels.map((label) => <span key={label}>{label}</span>)}</div>
      <div className="network-instruction">DRAG TO ORBIT · RIGHT-DRAG TO PAN · SCROLL TO ZOOM · CLICK A NEURON</div>
    </div>
  );
}
