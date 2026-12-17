import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Maximize2, Pause, Play, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { MLP, type NetworkSnapshot } from '../engine/mlp';
import { schwarzschildFragmentShader, schwarzschildVertexShader } from './SchwarzschildShader';
import { TesseractWorld } from './TesseractWorld';
import './SpacetimeExperience.css';

type Phase = 'approach' | 'tesseract';
type WorkerMessage =
  | { type: 'ready' | 'snapshot'; snapshot: NetworkSnapshot }
  | { type: 'status'; running: boolean; epoch?: number; runToken?: number };

type Props = {
  onBack: () => void;
  onImmersive: () => void;
};

const INITIAL = new MLP(2026).snapshot();

function measureModel(snapshot: NetworkSnapshot) {
  const hidden = snapshot.activations.slice(1, -1).flat();
  const meanActivation = hidden.length
    ? hidden.reduce((sum, value) => sum + Math.abs(value), 0) / hidden.length
    : 0;
  const gradients = snapshot.weightGradients.flat(2);
  const meanGradient = gradients.length
    ? gradients.reduce((sum, value) => sum + Math.abs(value), 0) / gradients.length
    : 0;
  return {
    activation: Math.min(1, meanActivation),
    gradient: Math.min(1, meanGradient * 16),
    loss: Math.max(0, Math.min(1, snapshot.loss / 2)),
  };
}

export default function SpacetimeExperience({ onBack, onImmersive }: Props) {
  const [snapshot, setSnapshot] = useState<NetworkSnapshot>(INITIAL);
  const [running, setRunning] = useState(false);
  const [workerReady, setWorkerReady] = useState(false);
  const [phase, setPhase] = useState<Phase>('approach');
  const [timeSlice, setTimeSlice] = useState(0);
  const [nearHorizon, setNearHorizon] = useState(false);
  const [graphicsError, setGraphicsError] = useState(false);

  const hostRef = useRef<HTMLDivElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const snapshotRef = useRef(snapshot);
  const runningRef = useRef(running);
  const phaseRef = useRef<Phase>(phase);
  const timeSliceRef = useRef(timeSlice);
  const distanceReadoutRef = useRef<HTMLSpanElement>(null);

  snapshotRef.current = snapshot;
  runningRef.current = running;
  phaseRef.current = phase;
  timeSliceRef.current = timeSlice;

  useEffect(() => {
    const worker = new Worker(new URL('../engine/training.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.type === 'ready') {
        setWorkerReady(true);
        setSnapshot(message.snapshot);
      } else if (message.type === 'snapshot') {
        setSnapshot(message.snapshot);
      } else if (message.type === 'status') {
        setRunning(message.running);
      }
    };
    worker.onerror = () => {
      setWorkerReady(false);
      setRunning(false);
    };
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const enterTesseract = useCallback(() => {
    phaseRef.current = 'tesseract';
    setPhase('tesseract');
  }, []);

  const returnToBlackHole = useCallback(() => {
    phaseRef.current = 'approach';
    setPhase('approach');
  }, []);

  const toggleTraining = () => {
    if (!workerReady) return;
    if (running) {
      setRunning(false);
      workerRef.current?.postMessage({ type: 'pause' });
    } else {
      setRunning(true);
      workerRef.current?.postMessage({ type: 'start', learningRate: 0.01 });
    }
  };

  const resetTraining = () => {
    setRunning(false);
    workerRef.current?.postMessage({ type: 'reset' });
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        depth: true,
        stencil: false,
      });
    } catch {
      setGraphicsError(true);
      return;
    }

    if (!renderer.capabilities.isWebGL2) {
      renderer.dispose();
      setGraphicsError(true);
      return;
    }

    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.setClearColor(0x01040a, 1);
    renderer.domElement.className = 'spacetime-canvas';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    const uniforms = {
      uResolution: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uYaw: { value: -0.16 },
      uPitch: { value: 0.27 },
      uDistance: { value: 46 },
      uMass: { value: 1.0 },
      uModelActivation: { value: 0 },
      uModelGradient: { value: 0 },
      uModelLoss: { value: 0.35 },
      uTraining: { value: 0 },
      uFade: { value: 0 },
    };

    const blackHoleScene = new THREE.Scene();
    const blackHoleCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 4);
    blackHoleCamera.position.z = 1;
    const fieldGeometry = new THREE.PlaneGeometry(2, 2);
    const fieldMaterial = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms,
      vertexShader: schwarzschildVertexShader,
      fragmentShader: schwarzschildFragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    const field = new THREE.Mesh(fieldGeometry, fieldMaterial);
    field.frustumCulled = false;
    blackHoleScene.add(field);

    const tesseract = new TesseractWorld(renderer.domElement);
    const renderPass = new RenderPass(blackHoleScene, blackHoleCamera);
    const composer = new EffectComposer(renderer);
    composer.addPass(renderPass);
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.40, 0.34, 0.90);
    composer.addPass(bloom);
    const transitionPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uOpacity: { value: 0 },
      },
      vertexShader: `varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
      fragmentShader: `uniform sampler2D tDiffuse;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  vec4 sceneColor = texture2D(tDiffuse, vUv);
  vec3 spaceBlack = vec3(0.0008, 0.002, 0.006);
  gl_FragColor = vec4(mix(sceneColor.rgb, spaceBlack, clamp(uOpacity, 0.0, 1.0)), sceneColor.a);
}`,
    });
    composer.addPass(transitionPass);
    composer.addPass(new OutputPass());

    let yaw = -0.16;
    let pitch = 0.27;
    let distance = 46;
    const introStartedAt = performance.now();
    const introDuration = 10500;
    let introActive = true;
    let transitionStartedAt: number | null = null;
    let pointerDown: { x: number; y: number } | null = null;
    let raf = 0;
    const clock = new THREE.Clock();
    let nearHorizonState = false;
    let phaseAtLastRender: Phase = 'approach';

    const setDistance = (next: number) => {
      distance = Math.max(4.25, Math.min(62, next));
      uniforms.uDistance.value = distance;
      if (distanceReadoutRef.current) distanceReadoutRef.current.textContent = distance.toFixed(1) + ' M';
      const near = distance < 7.5;
      if (near !== nearHorizonState) {
        nearHorizonState = near;
        setNearHorizon(near);
      }
    };

    setDistance(distance);

    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      // Render at native CSS-pixel resolution: sub-native rendering was visibly soft.
      // Cap only ultrawide/4K widths to keep the RTX 3050 memory budget predictable.
      const renderScale = Math.min(1.0, 2048 / width);
      const renderWidth = Math.max(1, Math.floor(width * renderScale));
      const renderHeight = Math.max(1, Math.floor(height * renderScale));
      renderer.setSize(renderWidth, renderHeight, false);
      composer.setSize(renderWidth, renderHeight);
      uniforms.uResolution.value.set(renderWidth, renderHeight);
      tesseract.resize(width / height);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (phaseRef.current !== 'approach') return;
      introActive = false;
      pointerDown = { x: event.clientX, y: event.clientY };
      renderer.domElement.setPointerCapture?.(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!pointerDown || phaseRef.current !== 'approach') return;
      const dx = event.clientX - pointerDown.x;
      const dy = event.clientY - pointerDown.y;
      yaw -= dx * 0.0044;
      pitch = Math.max(-1.22, Math.min(1.22, pitch + dy * 0.0044));
      pointerDown = { x: event.clientX, y: event.clientY };
      uniforms.uYaw.value = yaw;
      uniforms.uPitch.value = pitch;
    };
    const onPointerUp = () => {
      pointerDown = null;
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (phaseRef.current === 'approach') {
        introActive = false;
        setDistance(distance + event.deltaY * 0.018);
      } else {
        const forward = new THREE.Vector3();
        tesseract.camera.getWorldDirection(forward);
        tesseract.camera.position.addScaledVector(forward, -event.deltaY * 0.012);
      }
    };
    const onDoubleClick = () => {
      if (phaseRef.current !== 'approach') return;
      introActive = false;
      yaw = -0.16;
      pitch = 0.27;
      uniforms.uYaw.value = yaw;
      uniforms.uPitch.value = pitch;
      setDistance(27);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === 'KeyE' && phaseRef.current === 'approach') {
        introActive = false;
        enterTesseract();
      } else if (event.code === 'Backspace' && phaseRef.current === 'tesseract') {
        event.preventDefault();
        returnToBlackHole();
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('dblclick', onDoubleClick);
    window.addEventListener('keydown', onKeyDown);

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const stage = phaseRef.current;
      const metrics = measureModel(snapshotRef.current);

      if (stage === 'approach' && introActive) {
        const raw = Math.min(1, Math.max(0, (performance.now() - introStartedAt) / introDuration));
        const eased = 1 - Math.pow(1 - raw, 3);
        yaw = -0.16 + eased * 0.31;
        pitch = 0.27 - eased * 0.075;
        setDistance(46 - eased * 19);
        if (raw >= 1) introActive = false;
      }

      if (stage !== phaseAtLastRender) {
        phaseAtLastRender = stage;
        transitionStartedAt = elapsed;
        const returningToApproach = stage === 'approach';
        if (returningToApproach) {
          yaw = -0.16;
          pitch = 0.27;
          setDistance(30);
          tesseract.controls.enabled = false;
          bloom.strength = 0.40;
          renderPass.scene = blackHoleScene;
          renderPass.camera = blackHoleCamera;
        } else {
          tesseract.camera.position.set(0, 1.2, 57);
          tesseract.camera.lookAt(0, 0, 0);
          tesseract.controls.enabled = true;
          bloom.strength = 0.24;
          renderPass.scene = tesseract.scene;
          renderPass.camera = tesseract.camera;
        }
      }

      if (stage === 'approach') {
        uniforms.uTime.value = elapsed;
        uniforms.uYaw.value = yaw;
        uniforms.uPitch.value = pitch;
        uniforms.uDistance.value = distance;
        uniforms.uModelActivation.value = metrics.activation;
        uniforms.uModelGradient.value = metrics.gradient;
        uniforms.uModelLoss.value = metrics.loss;
        uniforms.uTraining.value = runningRef.current ? 1 : 0;
        uniforms.uFade.value = 0;
      } else {
        tesseract.controls.update(delta);
        tesseract.update(elapsed, timeSliceRef.current, metrics);
      }

      if (transitionStartedAt !== null) {
        const transitionProgress = Math.min(1, Math.max(0, (elapsed - transitionStartedAt) / 0.82));
        transitionPass.uniforms.uOpacity.value = 1 - transitionProgress;
        if (transitionProgress >= 1) transitionStartedAt = null;
      } else {
        transitionPass.uniforms.uOpacity.value = 0;
      }

      composer.render();
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      window.removeEventListener('keydown', onKeyDown);
      tesseract.dispose();
      fieldGeometry.dispose();
      fieldMaterial.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, [enterTesseract, returnToBlackHole]);

  const output = snapshot.activations[snapshot.activations.length - 1]?.[0] ?? 0.5;

  return (
    <main className="spacetime-shell">
      <div className="spacetime-render-host" ref={hostRef} />
      {graphicsError && (
        <div className="spacetime-error">
          <strong>REAL-TIME SPACETIME RENDERING UNAVAILABLE</strong>
          <span>This experience requires a working WebGL 2 context and a current GPU driver.</span>
        </div>
      )}
      <div className="spacetime-grain" aria-hidden="true" />
      <header className="spacetime-top">
        <button className="spacetime-wordmark" onClick={onBack} aria-label="Return to NEURALVERSE">
          <ArrowLeft size={15} /><span>NEURALVERSE</span>
        </button>
        <div className="spacetime-location">
          {phase === 'approach' ? 'GARGANTUA / SCHWARZSCHILD-INSPIRED LENSING' : 'TESSERACT / FOUR-DIMENSIONAL SPACE'}
        </div>
        <div className="spacetime-top-right">
          <span className={running ? 'spacetime-live is-running' : 'spacetime-live'}>
            <i />{running ? 'MODEL LEARNING' : workerReady ? 'MODEL PAUSED' : 'MODEL INITIALISING'}
          </span>
          <button className="spacetime-icon-button" onClick={onImmersive} aria-label="Toggle fullscreen">
            <Maximize2 size={15} />
          </button>
        </div>
      </header>

      <section className="spacetime-title" aria-label="Current spacetime environment">
        <span>{phase === 'approach' ? 'A JOURNEY THROUGH CURVED SPACETIME' : 'TIME IS NO LONGER A LINE'}</span>
        <h1>{phase === 'approach' ? <>BEYOND THE<br /><em>EVENT HORIZON.</em></> : <>THE FOURTH<br /><em>DIMENSION.</em></>}</h1>
        <p>{phase === 'approach'
          ? 'Light bends. Distance loses its meaning. Approach the horizon.'
          : 'Rotate through XW, YW and ZW. Move through the visible cross-sections of a four-dimensional object.'}</p>
      </section>

      {phase === 'approach' && (
        <div className="spacetime-near-field">
          <div className="spacetime-distance"><span>OBSERVER DISTANCE</span><strong ref={distanceReadoutRef}>38.0 M</strong></div>
          {nearHorizon && <button className="spacetime-cross" onClick={enterTesseract}>CROSS THE HORIZON <b>↗</b></button>}
        </div>
      )}

      {phase === 'tesseract' && (
        <div className="spacetime-time-control">
          <div><span>TIME SLICE / W-COORDINATE</span><strong>{timeSlice >= 0 ? '+' : ''}{timeSlice.toFixed(2)}</strong></div>
          <input
            aria-label="Four-dimensional time slice"
            type="range"
            min="-1"
            max="1"
            step="0.01"
            value={timeSlice}
            onChange={(event) => setTimeSlice(Number(event.target.value))}
          />
          <small>DRAG THE SLICE THROUGH THE HYPERCUBE</small>
        </div>
      )}

      <section className="spacetime-dock" aria-label="Live model controls">
        <div className="spacetime-metrics">
          <div><span>EPOCH</span><strong>{snapshot.epoch.toLocaleString('en-US')}</strong></div>
          <i />
          <div><span>LOSS</span><strong>{snapshot.loss.toFixed(5)}</strong></div>
          <i />
          <div><span>ACCURACY</span><strong>{(snapshot.accuracy * 100).toFixed(0)}<small>%</small></strong></div>
          <i />
          <div><span>MODEL OUTPUT</span><strong>{output.toFixed(4)}</strong></div>
        </div>
        <div className="spacetime-actions">
          <button className="spacetime-train" onClick={toggleTraining} disabled={!workerReady}>
            {running ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
            <span>{running ? 'PAUSE LEARNING' : 'TRAIN MODEL'}</span>
          </button>
          <button className="spacetime-reset" onClick={resetTraining} aria-label="Reset learning model" title="Reset model">
            <RotateCcw size={15} />
          </button>
        </div>
        <div className="spacetime-navigation">
          {phase === 'approach' ? (
            <>
              <span>DRAG <b>ORBIT</b></span><i />
              <span>SCROLL <b>APPROACH</b></span><i />
              <span>{nearHorizon ? 'E' : '—'} <b>{nearHorizon ? 'CROSS' : 'HORIZON'}</b></span>
            </>
          ) : (
            <>
              <span>W A S D <b>MOVE</b></span><i />
              <span>DRAG <b>LOOK</b></span><i />
              <span>BACKSPACE <b>RETURN</b></span>
              <button onClick={returnToBlackHole}>RETURN TO GARGANTUA</button>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
