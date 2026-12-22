import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { kerrFragmentShader, kerrVertexShader } from './KerrShader';
import { ShearingBoxMHD } from './plasmaSimulation';
import { TesseractWorld } from './TesseractWorld';
import './SpacetimeExperience.css';
import { calculateRenderSize } from './renderResolution';
import { dampScalar } from './cameraSmoothing';

type Phase = 'approach' | 'tesseract';

export default function SpacetimeExperience() {
  const [phase, setPhase] = useState<Phase>('approach');
  const [timeSlice, setTimeSlice] = useState(0);
  const [eventTime, setEventTime] = useState(0);
  const [timePlaying, setTimePlaying] = useState(true);
  const [nearHorizon, setNearHorizon] = useState(false);
  const [graphicsError, setGraphicsError] = useState(false);
  const [cinematicQuality, setCinematicQuality] = useState(true);
  const [insideVolume, setInsideVolume] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  const hostRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef<Phase>(phase);
  const timeSliceRef = useRef(timeSlice);
  const eventTimeRef = useRef(eventTime);
  const timePlayingRef = useRef(timePlaying);
  const cinematicQualityRef = useRef(cinematicQuality);
  const insideVolumeRef = useRef(insideVolume);
  const sceneReadyRef = useRef(sceneReady);
  const resizeSceneRef = useRef<(() => void) | null>(null);
  const distanceReadoutRef = useRef<HTMLSpanElement>(null);
  const resolutionReadoutRef = useRef<HTMLSpanElement>(null);
  const restartRef = useRef<(() => void) | null>(null);
  const spatialViewResetRef = useRef<(() => void) | null>(null);
  const spatialViewEnterRef = useRef<((normalizedW: number) => boolean) | null>(null);

  phaseRef.current = phase;
  timeSliceRef.current = timeSlice;
  eventTimeRef.current = eventTime;
  timePlayingRef.current = timePlaying;
  cinematicQualityRef.current = cinematicQuality;
  insideVolumeRef.current = insideVolume;
  sceneReadyRef.current = sceneReady;

  const enterTesseract = useCallback(() => {
    phaseRef.current = 'tesseract';
    setPhase('tesseract');
    setEventTime(0);
    eventTimeRef.current = 0;
    setTimePlaying(true);
    timePlayingRef.current = true;
    setInsideVolume(false);
    insideVolumeRef.current = false;
    setSceneReady(false);
    sceneReadyRef.current = false;
  }, []);

  const returnToBlackHole = useCallback(() => {
    phaseRef.current = 'approach';
    setPhase('approach');
    setInsideVolume(false);
    insideVolumeRef.current = false;
    setSceneReady(false);
    sceneReadyRef.current = false;
    setTimePlaying(false);
    timePlayingRef.current = false;
  }, []);

  const restartExperience = useCallback(() => {
    phaseRef.current = 'approach';
    setPhase('approach');
    setTimeSlice(0);
    setEventTime(0);
    eventTimeRef.current = 0;
    setTimePlaying(true);
    timePlayingRef.current = true;
    setNearHorizon(false);
    setInsideVolume(false);
    insideVolumeRef.current = false;
    setSceneReady(false);
    sceneReadyRef.current = false;
    restartRef.current?.();
  }, []);

  const centerSpatialView = useCallback(() => {
    setInsideVolume(false);
    insideVolumeRef.current = false;
    spatialViewResetRef.current?.();
  }, []);

  const toggleVolumeView = useCallback(() => {
    if (!sceneReadyRef.current) return;
    if (insideVolumeRef.current) {
      setInsideVolume(false);
      insideVolumeRef.current = false;
      spatialViewResetRef.current?.();
      return;
    }
    const entered = spatialViewEnterRef.current?.(timeSliceRef.current) ?? false;
    if (entered) {
      setInsideVolume(true);
      insideVolumeRef.current = true;
    }
  }, []);

  const toggleCinematicQuality = useCallback(() => {
    const next = !cinematicQualityRef.current;
    cinematicQualityRef.current = next;
    setCinematicQuality(next);
    resizeSceneRef.current?.();
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // Fullscreen can be denied by browser policy; the experience remains usable.
    }
  }, []);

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
        preserveDrawingBuffer: false,
      });
    } catch (error) {
      console.error('NEURALVERSE could not create a WebGL 2 renderer.', error);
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
    renderer.toneMappingExposure = 1.04;
    renderer.setClearColor(0x01040a, 1);
    renderer.domElement.className = 'spacetime-canvas';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    const plasmaSimulation = new ShearingBoxMHD(64);
    const plasmaTexture = new THREE.DataTexture(
      plasmaSimulation.getTextureData(),
      plasmaSimulation.size,
      plasmaSimulation.size,
      THREE.RGBAFormat,
      THREE.UnsignedByteType,
    );
    plasmaTexture.colorSpace = THREE.NoColorSpace;
    plasmaTexture.wrapS = THREE.RepeatWrapping;
    plasmaTexture.wrapT = THREE.RepeatWrapping;
    plasmaTexture.minFilter = THREE.LinearFilter;
    plasmaTexture.magFilter = THREE.LinearFilter;
    plasmaTexture.generateMipmaps = false;
    plasmaTexture.unpackAlignment = 1;
    plasmaTexture.needsUpdate = true;

    const uniforms = {
      uResolution: { value: new THREE.Vector2(1, 1) },
      uPlasmaTexture: { value: plasmaTexture },
      uTime: { value: 0 },
      uYaw: { value: -0.16 },
      uPitch: { value: 0.72 },
      uDistance: { value: 46 },
      uSpin: { value: 0.94 },
      uFade: { value: 0 },
      uRayStepLimit: { value: 8192 },
    };

    const blackHoleScene = new THREE.Scene();
    const blackHoleCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 4);
    blackHoleCamera.position.z = 1;
    const fieldGeometry = new THREE.PlaneGeometry(2, 2);
    const fieldMaterial = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms,
      vertexShader: kerrVertexShader,
      fragmentShader: kerrFragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    const field = new THREE.Mesh(fieldGeometry, fieldMaterial);
    field.frustumCulled = false;
    blackHoleScene.add(field);

    let tesseract: TesseractWorld;
    try {
      tesseract = new TesseractWorld(renderer.domElement);
      spatialViewResetRef.current = () => {
        // A manual recenter supersedes the automatic entrance camera move.
        tesseractEntryActive = false;
        tesseractEntryStart = null;
        setSceneReady(true);
        sceneReadyRef.current = true;
        tesseract.resetView();
      };
      spatialViewEnterRef.current = (normalizedW) => tesseract.enterVolume(normalizedW);
    } catch (error) {
      console.error('NEURALVERSE could not construct the four-dimensional environment.', error);
      setGraphicsError(true);
      fieldGeometry.dispose();
      fieldMaterial.dispose();
      plasmaTexture.dispose();
      renderer.dispose();
      host.removeChild(renderer.domElement);
      return;
    }

    const renderPass = new RenderPass(blackHoleScene, blackHoleCamera);
    const composer = new EffectComposer(renderer);
    composer.addPass(renderPass);
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.10, 0.16, 1.18);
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
  float fade = clamp(uOpacity, 0.0, 1.0);
  fade = fade * fade * (3.0 - 2.0 * fade);
  vec2 centered = vUv * 2.0 - 1.0;
  float edgeShade = smoothstep(0.45, 1.48, dot(centered, centered)) * 0.10;
  vec3 cinematic = sceneColor.rgb * (1.0 - edgeShade);
  gl_FragColor = vec4(mix(cinematic, spaceBlack, fade), sceneColor.a);
}`,
    });
    composer.addPass(transitionPass);

    const cinematicGradePass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uStrength: { value: 0 },
      },
      vertexShader: `varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
      fragmentShader: `uniform sampler2D tDiffuse;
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
}`,
    });
    composer.addPass(cinematicGradePass);
    composer.addPass(new OutputPass());

    let yaw = -0.16;
    let pitch = 0.72;
    let cameraYaw = yaw;
    let cameraPitch = pitch;
    let distance = 46;
    let cameraDistance = distance;
    let introStartedAt = performance.now();
    const introDuration = 10500;
    let introActive = true;
    let transitionStartedAt: number | null = null;
    let pointerDown: { x: number; y: number } | null = null;
    let raf = 0;
    const clock = new THREE.Clock();
    let nearHorizonState = false;
    let phaseAtLastRender: Phase = 'approach';
    let lastTimeUiSync = 0;
    let eventTimeDirection = 1;
    let tesseractEntryStart: number | null = null;
    let tesseractEntryActive = false;

    const setDistance = (next: number) => {
      distance = Math.max(4.25, Math.min(62, next));
      if (distanceReadoutRef.current) {
        distanceReadoutRef.current.textContent = distance.toFixed(1) + ' M';
      }
      const near = distance < 7.5;
      if (near !== nearHorizonState) {
        nearHorizonState = near;
        setNearHorizon(near);
      }
    };

    const resetCamera = () => {
      introStartedAt = performance.now();
      introActive = true;
      yaw = -0.16;
      pitch = 0.72;
      setDistance(46);
      nearHorizonState = false;
      setNearHorizon(false);
    };
    restartRef.current = resetCamera;
    setDistance(distance);

    const gl = renderer.getContext();
    const maxRenderbufferSize = Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    const maxViewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
    const maxGpuDimension = Math.min(
      renderer.capabilities.maxTextureSize,
      maxRenderbufferSize,
      Number(maxViewport[0]),
      Number(maxViewport[1]),
    );

    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      const useCinematicTarget = cinematicQualityRef.current;
      // Render in drawing-buffer pixels, with the 4K target capped by the
      // dimensions supported by the active GPU.
      const renderSize = calculateRenderSize(
        width,
        height,
        maxGpuDimension,
        useCinematicTarget ? 'cinematic' : 'balanced',
      );
      renderer.setSize(renderSize.width, renderSize.height, false);
      composer.setSize(renderSize.width, renderSize.height);
      uniforms.uResolution.value.set(renderSize.width, renderSize.height);
      if (resolutionReadoutRef.current) {
        resolutionReadoutRef.current.textContent = `${renderSize.width.toLocaleString()} × ${renderSize.height.toLocaleString()}`;
      }
      tesseract.resize(width / height);
    };
    resizeSceneRef.current = resize;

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
      yaw -= dx * 0.0038;
      pitch = Math.max(-1.18, Math.min(1.18, pitch + dy * 0.0038));
      pointerDown = { x: event.clientX, y: event.clientY };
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
      resetCamera();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement &&
          (target.isContentEditable || target.closest('input, button, textarea, select'))) {
        return;
      }
      if (event.code === 'KeyE' && phaseRef.current === 'approach' && distance < 7.5) {
        introActive = false;
        enterTesseract();
      } else if (event.code === 'Backspace' && phaseRef.current === 'tesseract') {
        event.preventDefault();
        returnToBlackHole();
      } else if (event.code === 'KeyC' && phaseRef.current === 'tesseract') {
        centerSpatialView();
      } else if (event.code === 'KeyV' && phaseRef.current === 'tesseract') {
        toggleVolumeView();
      } else if (event.code === 'KeyR') {
        restartExperience();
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

      if (stage === 'approach' && introActive) {
        const raw = Math.min(1, Math.max(0, (performance.now() - introStartedAt) / introDuration));
        const eased = 1 - Math.pow(1 - raw, 3);
        yaw = -0.16 + eased * 0.31;
        pitch = 0.72 - eased * 0.09;
        setDistance(46 - eased * 19);
        if (raw >= 1) introActive = false;
      }

      if (stage !== phaseAtLastRender) {
        phaseAtLastRender = stage;
        transitionStartedAt = elapsed;
        if (stage === 'approach') {
          yaw = -0.16;
          pitch = 0.72;
          setDistance(30);
          tesseract.cancelCameraTransition();
          tesseract.controls.enabled = false;
          tesseractEntryActive = false;
          tesseractEntryStart = null;
          bloom.strength = 0.10;
          bloom.radius = 0.16;
          bloom.threshold = 1.18;
          cinematicGradePass.uniforms.uStrength.value = 0;
          renderPass.scene = blackHoleScene;
          renderPass.camera = blackHoleCamera;
        } else {
          // Start outside the first frame and look down the receding corridor.
          // Begin beyond the spatial object, then glide inward toward it.
          // Controls remain locked during the entrance shot to preserve framing.
          tesseract.cancelCameraTransition();
          tesseract.camera.position.set(0, 1.35, 38);
          tesseract.camera.lookAt(0, 0, 0);
          eventTimeDirection = 1;
          setInsideVolume(false);
          insideVolumeRef.current = false;
          setSceneReady(false);
          sceneReadyRef.current = false;
          tesseract.controls.enabled = false;
          tesseractEntryStart = elapsed;
          tesseractEntryActive = true;
          // Keep emissive filaments bright, but prevent large soft highlights
          // from blooming into a featureless white sphere.
          bloom.strength = 0.27;
          bloom.radius = 0.24;
          bloom.threshold = 0.88;
          cinematicGradePass.uniforms.uStrength.value = 1;
          renderPass.scene = tesseract.scene;
          renderPass.camera = tesseract.camera;
        }
        resize();
      }

      if (stage === 'approach') {
        plasmaSimulation.step(delta);
        plasmaTexture.needsUpdate = true;
        cameraYaw = dampScalar(cameraYaw, yaw, delta, 9.0);
        cameraPitch = dampScalar(cameraPitch, pitch, delta, 9.0);
        cameraDistance = dampScalar(cameraDistance, distance, delta, 7.5);
        uniforms.uTime.value = elapsed;
        uniforms.uYaw.value = cameraYaw;
        uniforms.uPitch.value = cameraPitch;
        uniforms.uDistance.value = cameraDistance;
        uniforms.uFade.value = 0;
        uniforms.uRayStepLimit.value = cinematicQualityRef.current ? 8192 : 4096;
      } else {
        if (tesseractEntryActive && tesseractEntryStart !== null) {
          const entryProgress = Math.min(1, Math.max(0, (elapsed - tesseractEntryStart) / 4.8));
          const eased = entryProgress * entryProgress * (3 - 2 * entryProgress);
          const parallax = Math.sin(entryProgress * Math.PI);
          tesseract.camera.position.set(
            1.05 * parallax,
            1.35 - 1.05 * eased + 0.22 * parallax,
            38 - 22.2 * eased,
          );
          tesseract.camera.lookAt(0, 0, 0);
          if (entryProgress >= 1) {
            tesseractEntryActive = false;
            tesseract.controls.enabled = true;
            setSceneReady(true);
            sceneReadyRef.current = true;
          }
        } else {
          tesseract.controls.update(delta);
        }
        if (timePlayingRef.current) {
          let nextEventTime = eventTimeRef.current + delta * 0.085 * eventTimeDirection;
          if (nextEventTime >= 1) {
            nextEventTime = 1;
            eventTimeDirection = -1;
          } else if (nextEventTime <= -1) {
            nextEventTime = -1;
            eventTimeDirection = 1;
          }
          eventTimeRef.current = nextEventTime;
          if (elapsed - lastTimeUiSync > 0.075) {
            lastTimeUiSync = elapsed;
            setEventTime(nextEventTime);
          }
        }
        tesseract.update(elapsed, timeSliceRef.current, eventTimeRef.current);
      }

      if (transitionStartedAt !== null) {
        const transitionProgress = Math.min(1, Math.max(0, (elapsed - transitionStartedAt) / 2.25));
        transitionPass.uniforms.uOpacity.value = 1 - transitionProgress;
        if (transitionProgress >= 1) transitionStartedAt = null;
      } else {
        transitionPass.uniforms.uOpacity.value = 0;
      }

      try {
        composer.render();
      } catch (error) {
        console.error('NEURALVERSE render loop stopped.', error);
        cancelAnimationFrame(raf);
        setGraphicsError(true);
      }
    };
    raf = requestAnimationFrame(animate);

    return () => {
      restartRef.current = null;
      spatialViewResetRef.current = null;
      spatialViewEnterRef.current = null;
      resizeSceneRef.current = null;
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
      plasmaTexture.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, [enterTesseract, returnToBlackHole, restartExperience, centerSpatialView, toggleVolumeView]);

  return (
    <main className="spacetime-shell">
      <div className="spacetime-render-host" ref={hostRef} />
      {graphicsError && (
        <div className="spacetime-error" role="alert">
          <strong>THE SPACETIME RENDERER COULD NOT START</strong>
          <span>Check that browser hardware acceleration is enabled and that your graphics driver supports WebGL 2. The detailed error is in the browser console.</span>
          <button className="spacetime-restart" onClick={restartExperience}>RESTART EXPERIENCE</button>
        </div>
      )}
      <div className="spacetime-grain" aria-hidden="true" />
      <header className="spacetime-top">
        <button className="spacetime-wordmark" onClick={restartExperience} aria-label="Restart NEURALVERSE journey">
          <RotateCcw size={14} /><span>NEURALVERSE</span>
        </button>
        <div className="spacetime-location">
          {phase === 'approach' ? 'KERR SPACETIME / SPIN a* = 0.94' : 'FOUR SPATIAL DIMENSIONS / ONE TEMPORAL AXIS'}
        </div>
        <div className="spacetime-top-right">
          <span className="spacetime-live"><i />{phase === 'approach' ? 'EVENT HORIZON' : 'TESSERACT FIELD'}</span>
          <button
              className={`spacetime-quality-button ${cinematicQuality ? 'is-active' : ''}`}
              onClick={toggleCinematicQuality}
              aria-pressed={cinematicQuality}
              title={cinematicQuality ? 'Maximum 4K Kerr rendering enabled' : 'Enable maximum 4K Kerr rendering'}
            >
              <Sparkles size={12} />
              {cinematicQuality ? 'MAXIMUM 4K · KERR' : 'BALANCED KERR'}
          </button>
          <span className="spacetime-resolution-readout" ref={resolutionReadoutRef}>4K KERR TARGET</span>
          <button className="spacetime-icon-button" onClick={toggleFullscreen} aria-label="Toggle fullscreen">
            <Maximize2 size={15} />
          </button>
        </div>
      </header>

      <section className="spacetime-title" aria-label="Current environment">
        <span>{phase === 'approach' ? 'A GRAVITATIONAL JOURNEY' : 'A NEW SPATIAL DIMENSION'}</span>
        <h1>{phase === 'approach' ? <>BEYOND THE<br /><em>EVENT HORIZON.</em></> : <>THE SHAPE<br /><em>OF FOUR-DIMENSIONAL SPACE.</em></>}</h1>
        <p>{phase === 'approach'
          ? 'A distant observer. A field of stars. A black hole bending the light of the universe.'
          : 'Explore the fourth spatial coordinate W, then move through event time T. Spatial geometry and temporal evolution remain distinct and interactive.'}</p>
      </section>

      {phase === 'approach' && (
        <div className="spacetime-near-field">
          <div className="spacetime-distance"><span>OBSERVER DISTANCE</span><strong ref={distanceReadoutRef}>46.0 M</strong></div>
          {nearHorizon && <button className="spacetime-cross" onClick={enterTesseract}>CROSS THE HORIZON <b>↗</b></button>}
        </div>
      )}

      {phase === 'tesseract' && (
        <div className="spacetime-time-control spacetime-coordinate-panel">
          <section className="spacetime-coordinate-block">
            <div>
              <span>SPACE / W-COORDINATE</span>
              <strong>{timeSlice >= 0 ? '+' : ''}{timeSlice.toFixed(2)}</strong>
            </div>
            <input
              aria-label="Fourth spatial coordinate W"
              type="range"
              min="-1"
              max="1"
              step="0.01"
              value={timeSlice}
              onChange={(event) => setTimeSlice(Number(event.target.value))}
            />
            <small>HYPERSPHERE CROSS-SECTION · r = √(1 − w²)</small>
          </section>
          <div className="spacetime-coordinate-divider" />
          <section className="spacetime-coordinate-block">
            <div>
              <span>TIME / EVENT POSITION</span>
              <strong>{eventTime < 0 ? 'PAST ' : eventTime > 0 ? 'FUTURE +' : 'NOW '}{Math.abs(eventTime).toFixed(2)}</strong>
            </div>
            <input
              aria-label="Temporal event coordinate"
              type="range"
              min="-1"
              max="1"
              step="0.001"
              value={eventTime}
              onChange={(event) => {
                const nextTime = Number(event.target.value);
                eventTimeRef.current = nextTime;
                setEventTime(nextTime);
                setTimePlaying(false);
                timePlayingRef.current = false;
              }}
            />
            <div className="spacetime-time-labels"><span>PAST</span><span>PRESENT</span><span>FUTURE</span></div>
            <button
              className="spacetime-time-play"
              onClick={() => setTimePlaying((playing) => !playing)}
              aria-label={timePlaying ? 'Pause time evolution' : 'Play time evolution'}
            >
              {timePlaying ? <Pause size={12} /> : <Play size={12} />}
              {timePlaying ? 'PAUSE TIME' : 'PLAY TIME'}
            </button>
          </section>
        </div>
      )}

      <footer className="spacetime-footer">
        <div className="spacetime-navigation">
          {phase === 'approach' ? (
            <>
              <span>DRAG <b>ORBIT</b></span><i />
              <span>SCROLL <b>APPROACH</b></span><i />
              <span>{nearHorizon ? 'E' : '—'} <b>{nearHorizon ? 'CROSS' : 'APPROACH THE HORIZON'}</b></span>
            </>
          ) : (
            <>
              <span>W A S D <b>MOVE</b></span><i />
              <span>DRAG <b>LOOK</b></span><i />
              <span>SCROLL <b>FLY</b></span><i />
              <span>V <b>{insideVolume ? 'EXIT VOLUME' : 'ENTER VOLUME'}</b></span><i />
              <span>C <b>CENTER VIEW</b></span><i />
              <button
                className="spacetime-volume-button"
                onClick={toggleVolumeView}
                disabled={!sceneReady || (!insideVolume && Math.abs(timeSlice) >= 0.999)}
                aria-pressed={insideVolume}
                title="Move into or out of the visible 3D hypersphere cross-section"
              >
                {insideVolume ? 'EXIT VOLUME' : 'ENTER VOLUME'}
              </button>
              <button onClick={centerSpatialView}>CENTER VIEW</button>
              <button onClick={returnToBlackHole}>RETURN TO BLACK HOLE</button>
            </>
          )}
        </div>
        <span className="spacetime-footer-note">REAL-TIME WEBGL / ORIGINAL SPACETIME VISUALIZATION</span>
      </footer>
    </main>
  );
}
