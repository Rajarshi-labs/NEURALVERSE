import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { NetworkSnapshot } from '../engine/mlp';

type Props = { snapshot: NetworkSnapshot; onSelect: (layer: number, neuron: number) => void; selected: string | null };
type NodeMeta = { layer: number; neuron: number; position: THREE.Vector3 };

const layerSizes = [2, 8, 8, 1];
const layerLabels = ['INPUT', 'HIDDEN 01', 'HIDDEN 02', 'OUTPUT'];

function buildNetwork() {
  const nodes: NodeMeta[] = [];
  layerSizes.forEach((size, layer) => {
    for (let neuron = 0; neuron < size; neuron += 1) {
      const y = size === 1 ? 0 : ((size - 1) / 2 - neuron) * (size > 4 ? 0.57 : 1.15);
      nodes.push({ layer, neuron, position: new THREE.Vector3((layer - 1.5) * 3.15, y, Math.sin(neuron * 1.7 + layer) * 0.12) });
    }
  });
  const edges: Array<{ from: number; to: number; layer: number; source: number; target: number }> = [];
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
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.3, 13.5);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0x7da9ff, 1.45));
    const key = new THREE.PointLight(0x70a8ff, 48, 30); key.position.set(-3, 4, 7); scene.add(key);
    const violet = new THREE.PointLight(0x9b5cff, 30, 30); violet.position.set(4, -3, 4); scene.add(violet);

    const { nodes, edges } = buildNetwork();
    const sphere = new THREE.SphereGeometry(0.17, 24, 24);
    const nodeMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.24, metalness: 0.12, emissive: 0x173c70, emissiveIntensity: 1.15 });
    const nodeMesh = new THREE.InstancedMesh(sphere, nodeMaterial, nodes.length);
    nodeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    nodeMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(nodes.length * 3), 3);
    const dummy = new THREE.Object3D();
    nodes.forEach((node, index) => {
      dummy.position.copy(node.position);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      nodeMesh.setMatrixAt(index, dummy.matrix);
      nodeMesh.setColorAt(index, new THREE.Color(node.layer === 0 ? 0x65b8ff : node.layer === 3 ? 0xff9c77 : 0x9b78ff));
    });
    scene.add(nodeMesh);

    const linePositions = new Float32Array(edges.length * 6);
    const lineColors = new Float32Array(edges.length * 6);
    edges.forEach((edge, index) => {
      const a = nodes[edge.from].position; const b = nodes[edge.to].position;
      linePositions.set([a.x, a.y, a.z, b.x, b.y, b.z], index * 6);
    });
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    lineGeometry.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));
    const lineMaterial = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
    const lineMesh = new THREE.LineSegments(lineGeometry, lineMaterial);
    scene.add(lineMesh);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.006, 4, 180), new THREE.MeshBasicMaterial({ color: 0x24456f, transparent: true, opacity: 0.3 }));
    ring.rotation.x = Math.PI / 2.1; ring.position.z = -1.3; scene.add(ring);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 8;
    controls.maxDistance = 22;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    controls.autoRotate = !reducedMotion;
    controls.autoRotateSpeed = 0.28;
    controls.target.set(0, 0, 0);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const handleClick = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObject(nodeMesh)[0];
      if (hit?.instanceId !== undefined) {
        const node = nodes[hit.instanceId];
        onSelect(node.layer, node.neuron);
      }
    };
    renderer.domElement.addEventListener('pointerup', handleClick);

    const observer = new ResizeObserver(() => {
      const width = Math.max(1, host.clientWidth); const height = Math.max(1, host.clientHeight);
      camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height, false);
    });
    observer.observe(host);

    let raf = 0;
    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      controls.update();
      const data = snapshotRef.current;
      nodes.forEach((node, index) => {
        const activation = data.activations[node.layer]?.[node.neuron] ?? 0.25;
        const id = `${node.layer}:${node.neuron}`;
        const isSelected = selectedRef.current === id;
        const pulse = reducedMotion ? 1 : 0.96 + 0.07 * Math.sin(now * 0.0017 + index * 0.71);
        const scale = (0.82 + activation * 0.72) * pulse * (isSelected ? 1.48 : 1);
        dummy.position.copy(node.position);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        nodeMesh.setMatrixAt(index, dummy.matrix);
        const base = node.layer === 0 ? new THREE.Color(0x61b9ff) : node.layer === 3 ? new THREE.Color(0xffa37d) : new THREE.Color(0x947bff);
        const lit = base.clone().lerp(new THREE.Color(0xf2fbff), Math.max(0, Math.min(1, activation)) * 0.7 + (isSelected ? 0.25 : 0));
        nodeMesh.setColorAt(index, lit);
      });
      nodeMesh.instanceMatrix.needsUpdate = true;
      if (nodeMesh.instanceColor) nodeMesh.instanceColor.needsUpdate = true;
      edges.forEach((edge, index) => {
        const weight = data.weights[edge.layer]?.[edge.target]?.[edge.source] ?? 0;
        const magnitude = Math.min(1, Math.abs(weight) / 2.3);
        const active = data.activations[edge.layer]?.[edge.source] ?? 0;
        const color = weight >= 0 ? new THREE.Color(0x55baff) : new THREE.Color(0xd27cff);
        color.multiplyScalar(0.08 + magnitude * 0.56 + active * 0.14);
        lineColors.set([color.r, color.g, color.b, color.r, color.g, color.b], index * 6);
      });
      (lineGeometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      ring.rotation.z = reducedMotion ? 0 : Math.sin(now * 0.00011) * 0.04;
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf); observer.disconnect(); renderer.domElement.removeEventListener('pointerup', handleClick);
      controls.dispose(); sphere.dispose(); nodeMaterial.dispose(); nodeMesh.dispose(); lineGeometry.dispose(); lineMaterial.dispose(); ring.geometry.dispose(); (ring.material as THREE.Material).dispose();
      renderer.dispose(); if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, [onSelect]);

  return <div className="network-stage" ref={hostRef} aria-label="Interactive 3D neural network. Drag to rotate, scroll to zoom, click a neuron to inspect it.">
    <div className="network-axis axis-x" /><div className="network-axis axis-y" />
    <div className="layer-labels">{layerLabels.map((label) => <span key={label}>{label}</span>)}</div>
    <div className="network-instruction">DRAG TO ROTATE <span>·</span> SCROLL TO ZOOM <span>·</span> CLICK A NODE</div>
  </div>;
}