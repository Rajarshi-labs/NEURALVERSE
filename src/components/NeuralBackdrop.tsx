import { useEffect, useRef } from 'react';
import * as THREE from 'three';

type Props = { density?: number; className?: string };

const vertexShader = `
  attribute float aSize;
  attribute float aPhase;
  varying float vPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  void main() {
    vPhase = aPhase;
    vec3 p = position;
    p.x += sin(uTime * 0.18 + aPhase * 5.0) * 0.11;
    p.y += cos(uTime * 0.16 + aPhase * 4.0) * 0.12;
    p.z += sin(uTime * 0.12 + aPhase * 8.0) * 0.08;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aSize * uPixelRatio * (150.0 / max(1.0, -mvPosition.z));
  }
`;
const fragmentShader = `
  varying float vPhase;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float core = smoothstep(0.17, 0.0, d);
    float halo = smoothstep(0.5, 0.06, d) * 0.3;
    vec3 cold = vec3(0.25, 0.58, 1.0);
    vec3 violet = vec3(0.68, 0.35, 1.0);
    vec3 color = mix(cold, violet, 0.5 + 0.5 * sin(vPhase * 7.0));
    float alpha = (core + halo) * (0.54 + 0.22 * sin(vPhase * 3.0));
    if (alpha < 0.012) discard;
    gl_FragColor = vec4(color * (core * 1.4 + halo), alpha);
  }
`;

export default function NeuralBackdrop({ density = 420, className = '' }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);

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

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
    camera.position.set(0, 0, 12.5);
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const count = Math.min(density, 700);
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    let seed = 8241;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < count; i += 1) {
      const radius = 3.2 + rand() * 5.6;
      const angle = rand() * Math.PI * 2;
      positions[i * 3] = Math.cos(angle) * radius * 1.45;
      positions[i * 3 + 1] = (rand() - 0.5) * 8.5;
      positions[i * 3 + 2] = (rand() - 0.5) * 6.5;
      sizes[i] = 0.7 + rand() * 2.3;
      phases[i] = rand() * Math.PI * 2;
    }

    const pointGeometry = new THREE.BufferGeometry();
    pointGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pointGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    pointGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    const pointMaterial = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: renderer.getPixelRatio() } },
      vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(pointGeometry, pointMaterial);
    scene.add(points);

    const linePositions: number[] = [];
    for (let i = 0; i < count; i += 1) {
      let best = -1;
      let bestDistance = 2.15;
      for (let j = i + 1; j < count; j += 1) {
        const dx = positions[i * 3] - positions[j * 3];
        const dy = positions[i * 3 + 1] - positions[j * 3 + 1];
        const dz = positions[i * 3 + 2] - positions[j * 3 + 2];
        const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (distance < bestDistance) { bestDistance = distance; best = j; }
      }
      if (best >= 0) {
        linePositions.push(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
        linePositions.push(positions[best * 3], positions[best * 3 + 1], positions[best * 3 + 2]);
      }
    }
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    const lines = new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({ color: 0x3d6caa, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(lines);

    const pointer = { x: 0, y: 0 };
    const onPointer = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    host.addEventListener('pointermove', onPointer, { passive: true });

    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      camera.aspect = width / height;
      camera.position.z = width < 640 ? 15.5 : 12.5;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    let animationId = 0;
    let visible = !document.hidden;
    const animate = (now: number) => {
      animationId = requestAnimationFrame(animate);
      if (!visible) return;
      const time = now * 0.001;
      pointMaterial.uniforms.uTime.value = reducedMotion ? 0 : time;
      const targetX = reducedMotion ? 0 : pointer.x * 0.12;
      const targetY = reducedMotion ? 0 : -pointer.y * 0.08;
      camera.position.x += (targetX - camera.position.x) * 0.018;
      camera.position.y += (targetY - camera.position.y) * 0.018;
      points.rotation.y = reducedMotion ? 0 : Math.sin(time * 0.05) * 0.055;
      lines.rotation.y = points.rotation.y;
      renderer.render(scene, camera);
    };
    const onVisibility = () => { visible = !document.hidden; };
    document.addEventListener('visibilitychange', onVisibility);
    animationId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationId);
      document.removeEventListener('visibilitychange', onVisibility);
      host.removeEventListener('pointermove', onPointer);
      observer.disconnect();
      pointGeometry.dispose(); pointMaterial.dispose(); lineGeometry.dispose();
      lines.material.dispose(); renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, [density]);

  return <div ref={hostRef} className={`neural-backdrop ${className}`} aria-hidden="true" />;
}