import { useCallback, useEffect, useRef, useState } from 'react';
import { Info, Maximize2, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { kerrFragmentShader, kerrVertexShader } from './KerrShader';
import { ShearingBoxMHD } from './plasmaSimulation';
import {
  DEFAULT_PLANE_ROTATION_OFFSETS,
  DEFAULT_TESSERACT_DISPLAY_OPTIONS,
  TesseractWorld,
  type PlaneRotationOffsets,
  type TesseractDisplayOptions,
} from './TesseractWorld';
import { kerrOuterHorizonRadius, kerrProgradeIscoRadius } from './kerrGeodesic';
import './SpacetimeExperience.css';
import { calculateRenderSize } from './renderResolution';
import { dampScalar } from './cameraSmoothing';

type Phase = 'approach' | 'tesseract';

interface SavedVisualizationPreset {
  version: 1;
  kerrSpin: number;
  viewInclination: number;
  observerDistance: number;
  diskExposure: number;
  highOrderGain: number;
  timeSlice: number;
  eventTime: number;
  planeRotations: PlaneRotationOffsets;
  geometryLayers: TesseractDisplayOptions;
}

function isSavedVisualizationPreset(value: unknown): value is SavedVisualizationPreset {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<SavedVisualizationPreset>;
  const rotations = item.planeRotations;
  const layers = item.geometryLayers;
  return item.version === 1
    && typeof item.kerrSpin === 'number' && Number.isFinite(item.kerrSpin) && item.kerrSpin >= 0 && item.kerrSpin <= 0.998
    && typeof item.viewInclination === 'number' && Number.isFinite(item.viewInclination) && item.viewInclination >= 5 && item.viewInclination <= 85
    && typeof item.observerDistance === 'number' && Number.isFinite(item.observerDistance) && item.observerDistance >= 4.25 && item.observerDistance <= 62
    && typeof item.diskExposure === 'number' && Number.isFinite(item.diskExposure) && item.diskExposure >= 0.5 && item.diskExposure <= 3.2
    && typeof item.highOrderGain === 'number' && Number.isFinite(item.highOrderGain) && item.highOrderGain >= 0.5 && item.highOrderGain <= 3.5
    && typeof item.timeSlice === 'number' && Number.isFinite(item.timeSlice) && item.timeSlice >= -1 && item.timeSlice <= 1
    && typeof item.eventTime === 'number' && Number.isFinite(item.eventTime) && item.eventTime >= -1 && item.eventTime <= 1
    && !!rotations && ['xy', 'xz', 'xw', 'yz', 'yw', 'zw'].every((key) =>
      typeof rotations[key as keyof PlaneRotationOffsets] === 'number'
      && Number.isFinite(rotations[key as keyof PlaneRotationOffsets])
      && Math.abs(rotations[key as keyof PlaneRotationOffsets]) <= Math.PI
    )
    && !!layers
    && ['vertices', 'edges', 'cells', 'slice', 'axes'].every((key) =>
      typeof layers[key as keyof TesseractDisplayOptions] === 'boolean'
    );
}

const PRESET_STORAGE_KEY = 'neuralverse.visualization-preset.v1';

export default function SpacetimeExperience() {
  const [phase, setPhase] = useState<Phase>('approach');
  const [timeSlice, setTimeSlice] = useState(0);
  const [eventTime, setEventTime] = useState(0);
  const [timePlaying, setTimePlaying] = useState(true);
  const [entryAvailable, setEntryAvailable] = useState(false);
  const [graphicsError, setGraphicsError] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [cinematicQuality, setCinematicQuality] = useState(true);
  const [insideVolume, setInsideVolume] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [kerrSpin, setKerrSpin] = useState(0.94);
  const [viewInclination, setViewInclination] = useState(49);
  const [observerDistance, setObserverDistance] = useState(46);
  const [diskExposure, setDiskExposure] = useState(1.65);
  const [highOrderGain, setHighOrderGain] = useState(1.65);
  const [planeRotations, setPlaneRotations] = useState<PlaneRotationOffsets>({
    ...DEFAULT_PLANE_ROTATION_OFFSETS,
  });
  const [geometryLayers, setGeometryLayers] = useState<TesseractDisplayOptions>({
    ...DEFAULT_TESSERACT_DISPLAY_OPTIONS,
  });
  const [scienceInfoOpen, setScienceInfoOpen] = useState(false);
  const [presetMessage, setPresetMessage] = useState('');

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
  const kerrPresetRef = useRef<((preset: 'cinematic' | 'face-on' | 'edge-on') => void) | null>(null);
  const observerDistanceSetRef = useRef<((distance: number) => void) | null>(null);
  const kerrSpinRef = useRef(kerrSpin);
  const inclinationRef = useRef(viewInclination);
  const diskExposureRef = useRef(diskExposure);
  const highOrderGainRef = useRef(highOrderGain);
  const planeRotationsRef = useRef(planeRotations);
  const geometryLayersRef = useRef(geometryLayers);

  phaseRef.current = phase;
  timeSliceRef.current = timeSlice;
  eventTimeRef.current = eventTime;
  timePlayingRef.current = timePlaying;
  cinematicQualityRef.current = cinematicQuality;
  insideVolumeRef.current = insideVolume;
  sceneReadyRef.current = sceneReady;
  kerrSpinRef.current = kerrSpin;
  inclinationRef.current = viewInclination;
  diskExposureRef.current = diskExposure;
  highOrderGainRef.current = highOrderGain;
  planeRotationsRef.current = planeRotations;
  geometryLayersRef.current = geometryLayers;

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
    setEntryAvailable(false);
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

  const saveVisualizationPreset = useCallback(() => {
    const preset: SavedVisualizationPreset = {
      version: 1,
      kerrSpin,
      viewInclination,
      observerDistance,
      diskExposure,
      highOrderGain,
      timeSlice,
      eventTime,
      planeRotations,
      geometryLayers,
    };
    try {
      window.localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(preset));
      setPresetMessage('PRESET SAVED ON THIS DEVICE');
    } catch {
      setPresetMessage('PRESET STORAGE IS UNAVAILABLE');
    }
  }, [kerrSpin, viewInclination, observerDistance, diskExposure, highOrderGain, timeSlice, eventTime, planeRotations, geometryLayers]);

  const restoreVisualizationPreset = useCallback(() => {
    try {
      const stored = window.localStorage.getItem(PRESET_STORAGE_KEY);
      if (!stored) {
        setPresetMessage('NO SAVED PRESET FOUND');
        return;
      }
      const parsed: unknown = JSON.parse(stored);
      if (!isSavedVisualizationPreset(parsed)) {
        setPresetMessage('SAVED PRESET IS INVALID');
        return;
      }
      setKerrSpin(parsed.kerrSpin);
      setViewInclination(parsed.viewInclination);
      setObserverDistance(parsed.observerDistance);
      observerDistanceSetRef.current?.(parsed.observerDistance);
      setDiskExposure(parsed.diskExposure);
      setHighOrderGain(parsed.highOrderGain);
      setTimeSlice(parsed.timeSlice);
      setEventTime(parsed.eventTime);
      eventTimeRef.current = parsed.eventTime;
      setTimePlaying(false);
      timePlayingRef.current = false;
      setPlaneRotations({ ...parsed.planeRotations });
      setGeometryLayers({ ...parsed.geometryLayers });
      setPresetMessage('PRESET RESTORED');
      // The inclination ref updates on the next React render; the Kerr camera
      // eases toward it without overwriting the restored custom angle preset.
    } catch {
      setPresetMessage('PRESET COULD NOT BE READ');
    }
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
      uSpin: { value: kerrSpinRef.current },
      uDiskExposure: { value: diskExposureRef.current },
      uHighOrderGain: { value: highOrderGainRef.current },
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
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.28, 0.92);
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
    let pitch = Math.PI / 2 - inclinationRef.current * Math.PI / 180;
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
    let contextLost = false;
    const clock = new THREE.Clock();
    let entryAvailableState = false;
    let phaseAtLastRender: Phase = 'approach';
    let lastTimeUiSync = 0;
    let eventTimeDirection = 1;
    let tesseractEntryStart: number | null = null;
    let tesseractEntryActive = false;

    const setDistance = (next: number, syncControl = false) => {
      distance = Math.max(4.25, Math.min(62, next));
      if (syncControl) setObserverDistance(distance);
      if (distanceReadoutRef.current) {
        distanceReadoutRef.current.textContent = distance.toFixed(1) + ' M';
      }
      const near = distance < 7.5;
      if (near !== entryAvailableState) {
        entryAvailableState = near;
        setEntryAvailable(near);
      }
    };

    const resetCamera = () => {
      introStartedAt = performance.now();
      introActive = true;
      yaw = -0.16;
      pitch = Math.PI / 2 - inclinationRef.current * Math.PI / 180;
      setDistance(46, true);
      entryAvailableState = false;
      setEntryAvailable(false);
    };
    restartRef.current = resetCamera;
    observerDistanceSetRef.current = (nextDistance) => {
      introActive = false;
      setDistance(nextDistance, true);
    };
    kerrPresetRef.current = (preset) => {
      introActive = false;
      if (preset === 'face-on') {
        yaw = -0.18;
        pitch = 1.48;
        setDistance(24, true);
      } else if (preset === 'edge-on') {
        yaw = -0.08;
        pitch = 0.08;
        setDistance(25, true);
      } else {
        yaw = -0.16;
        pitch = Math.PI / 2 - 49 * Math.PI / 180;
        setDistance(27, true);
      }
      const nextInclination = THREE.MathUtils.clamp(90 - pitch * 180 / Math.PI, 5, 85);
      inclinationRef.current = nextInclination;
      setViewInclination(Math.round(nextInclination));
    };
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
      pitch = Math.max(0.08, Math.min(1.48, pitch + dy * 0.0038));
      const nextInclination = THREE.MathUtils.clamp(90 - pitch * 180 / Math.PI, 5, 85);
      inclinationRef.current = nextInclination;
      setViewInclination(Math.round(nextInclination));
      pointerDown = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = () => {
      pointerDown = null;
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (phaseRef.current === 'approach') {
        introActive = false;
        setDistance(distance + event.deltaY * 0.018, true);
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
      if (contextLost) return;
      raf = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const stage = phaseRef.current;

      if (stage === 'approach' && introActive) {
        const raw = Math.min(1, Math.max(0, (performance.now() - introStartedAt) / introDuration));
        const eased = 1 - Math.pow(1 - raw, 3);
        yaw = -0.16 + eased * 0.31;
        const targetPitch = Math.PI / 2 - inclinationRef.current * Math.PI / 180;
        pitch = targetPitch + (1 - eased) * 0.09;
        setDistance(46 - eased * 19);
        if (raw >= 1) {
          introActive = false;
          setDistance(27, true);
        }
      }

      if (stage !== phaseAtLastRender) {
        phaseAtLastRender = stage;
        transitionStartedAt = elapsed;
        if (stage === 'approach') {
          yaw = -0.16;
          pitch = Math.PI / 2 - inclinationRef.current * Math.PI / 180;
          setDistance(30, true);
          tesseract.cancelCameraTransition();
          tesseract.controls.enabled = false;
          tesseractEntryActive = false;
          tesseractEntryStart = null;
          bloom.strength = 0.22;
          bloom.radius = 0.28;
          bloom.threshold = 0.92;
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
        if (!pointerDown && !introActive) {
          const targetPitch = Math.PI / 2 - inclinationRef.current * Math.PI / 180;
          pitch = dampScalar(pitch, targetPitch, delta, 5.0);
        }
        cameraPitch = dampScalar(cameraPitch, pitch, delta, 9.0);
        cameraDistance = dampScalar(cameraDistance, distance, delta, 7.5);
        uniforms.uSpin.value = kerrSpinRef.current;
        uniforms.uDiskExposure.value = diskExposureRef.current;
        uniforms.uHighOrderGain.value = highOrderGainRef.current;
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
        tesseract.update(
          elapsed,
          timeSliceRef.current,
          eventTimeRef.current,
          planeRotationsRef.current,
          geometryLayersRef.current,
        );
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
    const onWebGLContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      cancelAnimationFrame(raf);
      setContextLost(true);
    };
    const onWebGLContextRestored = () => {
      contextLost = false;
      setContextLost(false);
      setGraphicsError(false);
      resize();
      raf = requestAnimationFrame(animate);
    };
    renderer.domElement.addEventListener('webglcontextlost', onWebGLContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onWebGLContextRestored, false);
    raf = requestAnimationFrame(animate);

    return () => {
      restartRef.current = null;
      kerrPresetRef.current = null;
      observerDistanceSetRef.current = null;
      spatialViewResetRef.current = null;
      spatialViewEnterRef.current = null;
      resizeSceneRef.current = null;
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onWebGLContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', onWebGLContextRestored, false);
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
      {contextLost && (
        <div className="spacetime-error" role="alert">
          <strong>GRAPHICS CONTEXT LOST</strong>
          <span>The browser or GPU reset WebGL. NEURALVERSE will resume automatically if the browser restores the graphics context.</span>
        </div>
      )}
      <div className="spacetime-grain" aria-hidden="true" />
      <header className="spacetime-top">
        <button className="spacetime-wordmark" onClick={restartExperience} aria-label="Restart NEURALVERSE journey">
          <RotateCcw size={14} /><span>NEURALVERSE</span>
        </button>
        <div className="spacetime-location">
          {phase === 'approach' ? `KERR SPACETIME / SPIN a* = ${kerrSpin.toFixed(3)}` : 'FOUR SPATIAL DIMENSIONS / ONE TEMPORAL AXIS'}
        </div>
        <div className="spacetime-top-right">
          <button
            className="spacetime-icon-button spacetime-info-button"
            onClick={() => setScienceInfoOpen((open) => !open)}
            aria-label={scienceInfoOpen ? 'Close scientific notes' : 'Open scientific notes'}
            aria-expanded={scienceInfoOpen}
            title="Scientific notes and model limitations"
          >
            <Info size={15} />
          </button>
          <span className="spacetime-live"><i />{phase === 'approach' ? 'KERR LENSING LIVE' : 'TESSERACT FIELD'}</span>
          <button
              className={`spacetime-quality-button ${cinematicQuality ? 'is-active' : ''}`}
              onClick={toggleCinematicQuality}
              aria-pressed={cinematicQuality}
              title={phase === 'approach'
              ? (cinematicQuality ? 'Maximum cinematic Kerr rendering enabled' : 'Enable maximum cinematic Kerr rendering')
              : (cinematicQuality ? 'Maximum spatial rendering enabled' : 'Enable maximum spatial rendering')}
            >
              <Sparkles size={12} />
              {phase === 'approach'
                ? (cinematicQuality ? 'MAXIMUM 4K · KERR' : 'BALANCED KERR')
                : (cinematicQuality ? 'MAXIMUM 4D' : 'BALANCED 4D')}
          </button>
          <span className="spacetime-resolution-readout" ref={resolutionReadoutRef}>4K KERR TARGET</span>
          <button className="spacetime-icon-button" onClick={toggleFullscreen} aria-label="Toggle fullscreen">
            <Maximize2 size={15} />
          </button>
        </div>
      </header>

      <section className="spacetime-title" aria-label="Current environment">
        <span>{phase === 'approach' ? 'A GRAVITATIONAL JOURNEY' : 'A NEW SPATIAL DIMENSION'}</span>
        <h1>{phase === 'approach' ? <>THE GRAVITATIONAL<br /><em>EDGE OF LIGHT.</em></> : <>THE SHAPE<br /><em>OF FOUR-DIMENSIONAL SPACE.</em></>}</h1>
        <p>{phase === 'approach'
          ? 'A distant observer. A field of stars. A black hole bending the light of the universe.'
          : 'Explore the fourth spatial coordinate W, then move through event time T. Spatial geometry and temporal evolution remain distinct and interactive.'}</p>
      </section>

      {phase === 'approach' && (
        <div className="spacetime-near-field">
          <div className="spacetime-distance"><span>OBSERVER DISTANCE</span><strong ref={distanceReadoutRef}>46.0 M</strong></div>
          {entryAvailable && <button className="spacetime-cross" onClick={enterTesseract}>ENTER THE 4D FIELD <b>↗</b></button>}
        </div>
      )}

      {phase === 'approach' && (
        <aside className="spacetime-kerr-panel" aria-label="Kerr black hole controls">
          <div className="spacetime-panel-heading">
            <span>KERR PARAMETERS</span>
            <small>G = M = c = 1</small>
          </div>
          <label className="spacetime-range-control">
            <span>BLACK-HOLE SPIN <strong>{kerrSpin.toFixed(3)}</strong></span>
            <input
              aria-label="Kerr dimensionless spin"
              type="range"
              min="0"
              max="0.998"
              step="0.001"
              value={kerrSpin}
              onChange={(event) => setKerrSpin(Number(event.target.value))}
            />
          </label>
          <label className="spacetime-range-control">
            <span>VIEW INCLINATION <strong>{viewInclination}°</strong></span>
            <input
              aria-label="Observer inclination from black-hole spin axis"
              type="range"
              min="5"
              max="85"
              step="1"
              value={viewInclination}
              onChange={(event) => setViewInclination(Number(event.target.value))}
            />
          </label>
          <label className="spacetime-range-control">
            <span>OBSERVER DISTANCE <strong>{observerDistance.toFixed(1)} M</strong></span>
            <input
              aria-label="Observer distance in gravitational radii"
              type="range"
              min="4.25"
              max="62"
              step="0.25"
              value={observerDistance}
              onChange={(event) => {
                const nextDistance = Number(event.target.value);
                setObserverDistance(nextDistance);
                observerDistanceSetRef.current?.(nextDistance);
              }}
            />
          </label>
          <label className="spacetime-range-control">
            <span>DISK RADIANCE <strong>{diskExposure.toFixed(2)}×</strong></span>
            <input
              aria-label="Accretion disk radiance multiplier"
              type="range"
              min="0.5"
              max="3.2"
              step="0.05"
              value={diskExposure}
              onChange={(event) => setDiskExposure(Number(event.target.value))}
            />
          </label>
          <label className="spacetime-range-control">
            <span>HIGH-ORDER IMAGE GAIN <strong>{highOrderGain.toFixed(2)}×</strong></span>
            <input
              aria-label="Higher-order lensed disk image visibility gain"
              type="range"
              min="0.5"
              max="3.5"
              step="0.05"
              value={highOrderGain}
              onChange={(event) => setHighOrderGain(Number(event.target.value))}
            />
          </label>
          <div className="spacetime-kerr-readouts">
            <div><span>OUTER HORIZON r+</span><strong>{kerrOuterHorizonRadius(kerrSpin).toFixed(3)} M</strong></div>
            <div><span>PROGRADE ISCO</span><strong>{kerrProgradeIscoRadius(kerrSpin).toFixed(3)} M</strong></div>
          </div>
          <div className="spacetime-preset-row" aria-label="Kerr camera presets">
            <button onClick={() => kerrPresetRef.current?.('face-on')}>FACE-ON</button>
            <button onClick={() => kerrPresetRef.current?.('cinematic')}>CINEMATIC</button>
            <button onClick={() => kerrPresetRef.current?.('edge-on')}>EDGE-ON</button>
          </div>
          <div className="spacetime-preset-row">
            <button onClick={saveVisualizationPreset}>SAVE PRESET</button>
            <button onClick={restoreVisualizationPreset}>RESTORE PRESET</button>
            <button onClick={() => {
              setKerrSpin(0.94);
              setViewInclination(49);
              setDiskExposure(1.65);
              setHighOrderGain(1.65);
              kerrPresetRef.current?.('cinematic');
              setPresetMessage('KERR DEFAULTS RESTORED');
            }}>RESET KERR</button>
          </div>
        </aside>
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

      {phase === 'tesseract' && (
        <aside className="spacetime-geometry-panel">
          <details>
            <summary>4D ROTATION / CONSTRUCTION</summary>
            <div className="spacetime-geometry-content">
              <div className="spacetime-geometry-section-label">INDEPENDENT PLANE ROTATIONS</div>
              {([
                ['xy', 'XY'], ['xz', 'XZ'], ['xw', 'XW'],
                ['yz', 'YZ'], ['yw', 'YW'], ['zw', 'ZW'],
              ] as const).map(([plane, label]) => (
                <label className="spacetime-plane-control" key={plane}>
                  <span>{label} <strong>{Math.round(planeRotations[plane] * 180 / Math.PI)}°</strong></span>
                  <input
                    aria-label={`4D ${label} plane rotation offset`}
                    type="range"
                    min="-180"
                    max="180"
                    step="1"
                    value={Math.round(planeRotations[plane] * 180 / Math.PI)}
                    onChange={(event) => {
                      const angle = Number(event.target.value) * Math.PI / 180;
                      setPlaneRotations((current) => ({ ...current, [plane]: angle }));
                    }}
                  />
                </label>
              ))}
              <div className="spacetime-geometry-section-label">GEOMETRY LAYERS</div>
              <div className="spacetime-layer-grid">
                <label><input type="checkbox" checked={geometryLayers.vertices} onChange={(event) => setGeometryLayers((current) => ({ ...current, vertices: event.target.checked }))} /> VERTICES</label>
                <label><input type="checkbox" checked={geometryLayers.edges} onChange={(event) => setGeometryLayers((current) => ({ ...current, edges: event.target.checked }))} /> EDGES</label>
                <label><input type="checkbox" checked={geometryLayers.cells} onChange={(event) => setGeometryLayers((current) => ({ ...current, cells: event.target.checked }))} /> 2-FACES</label>
                <label><input type="checkbox" checked={geometryLayers.slice} onChange={(event) => setGeometryLayers((current) => ({ ...current, slice: event.target.checked }))} /> W-SLICE CUBE</label>
                <label><input type="checkbox" checked={geometryLayers.axes} onChange={(event) => setGeometryLayers((current) => ({ ...current, axes: event.target.checked }))} /> X/Y/Z/W AXES</label>
              </div>
              {geometryLayers.axes && (
                <div className="spacetime-axis-legend" aria-label="Coordinate axis colors">
                  <span><i className="axis-x" /> X</span>
                  <span><i className="axis-y" /> Y</span>
                  <span><i className="axis-z" /> Z</span>
                  <span><i className="axis-w" /> W</span>
                </div>
              )}
              <div className="spacetime-preset-row spacetime-four-d-presets">
                <button onClick={() => setPlaneRotations({ ...DEFAULT_PLANE_ROTATION_OFFSETS })}>PURE HYPERCUBE</button>
                <button onClick={() => setPlaneRotations({ xy: 0.65, xz: 0, xw: 0.82, yz: 0, yw: 0, zw: -0.45 })}>DUAL ROTATION</button>
                <button onClick={() => setPlaneRotations({ xy: 0, xz: -0.62, xw: 0.92, yz: 0.45, yw: -0.72, zw: 0.58 })}>SPACETIME TWIST</button>
              </div>
              <div className="spacetime-preset-row">
                <button onClick={saveVisualizationPreset}>SAVE PRESET</button>
                <button onClick={restoreVisualizationPreset}>RESTORE PRESET</button>
              </div>
              <button className="spacetime-geometry-reset" onClick={() => {
                setPlaneRotations({ ...DEFAULT_PLANE_ROTATION_OFFSETS });
                setGeometryLayers({ ...DEFAULT_TESSERACT_DISPLAY_OPTIONS });
                setTimeSlice(0);
                setEventTime(0);
                eventTimeRef.current = 0;
                setTimePlaying(true);
                timePlayingRef.current = true;
                setPresetMessage('4D DEFAULTS RESTORED');
              }}>RESET 4D GEOMETRY</button>
              {presetMessage && <div className="spacetime-preset-message" role="status">{presetMessage}</div>}
            </div>
          </details>
        </aside>
      )}

      {scienceInfoOpen && (
        <aside className="spacetime-science-panel" role="dialog" aria-label="Scientific notes and model limitations">
          <div className="spacetime-science-heading">
            <span>NEURALVERSE / MODEL NOTES</span>
            <button onClick={() => setScienceInfoOpen(false)} aria-label="Close scientific notes">×</button>
          </div>
          {phase === 'approach' ? (
            <>
              <h2>KERR BLACK-HOLE LENSING</h2>
              <p>Each screen pixel traces a backward light ray through a rotating Kerr spacetime. The ray solver uses the conserved Carter quantities and follows repeated crossings of the equatorial emission disk.</p>
              <div className="spacetime-science-facts">
                <div><span>SPIN</span><strong>a* = {kerrSpin.toFixed(3)}</strong></div>
                <div><span>HORIZON</span><strong>{kerrOuterHorizonRadius(kerrSpin).toFixed(3)} M</strong></div>
                <div><span>PROGRADE ISCO</span><strong>{kerrProgradeIscoRadius(kerrSpin).toFixed(3)} M</strong></div>
                <div><span>OBSERVER INCLINATION</span><strong>{viewInclination}°</strong></div>
              </div>
              <p className="spacetime-science-caveat">The disk is driven by a reduced 2D Newtonian resistive-MHD patch model. This is not a global 3D GRMHD simulation or a full polarized relativistic radiative-transfer pipeline. DISK RADIANCE and HIGH-ORDER IMAGE GAIN change display weighting, not the underlying spacetime or photon paths.</p>
            </>
          ) : (
            <>
              <h2>FOUR-DIMENSIONAL GEOMETRY</h2>
              <p>The tesseract has 16 vertices, 32 edges, 24 square faces and 8 cubic cells. Its coordinates are rotated in six independent planes and projected from four dimensions into the three-dimensional WebGL scene.</p>
              <div className="spacetime-science-facts">
                <div><span>SPATIAL COORDINATE</span><strong>W = {timeSlice.toFixed(2)}</strong></div>
                <div><span>EVENT PARAMETER</span><strong>T = {eventTime.toFixed(2)}</strong></div>
                <div><span>ROTATION PLANES</span><strong>6 INDEPENDENT</strong></div>
                <div><span>W-SLICE RADIUS</span><strong>{Math.sqrt(Math.max(0, 1 - timeSlice * timeSlice)).toFixed(3)}</strong></div>
              </div>
              <p className="spacetime-science-caveat">W is a fourth spatial coordinate in the mathematical model; the display shows a projection and a fixed-W cross-section, not a literal fourth spatial direction. T is the visualization's event-state parameter.</p>
            </>
          )}
        </aside>
      )}

      <footer className="spacetime-footer">
        <div className="spacetime-navigation">
          {phase === 'approach' ? (
            <>
              <span>DRAG <b>ORBIT</b></span><i />
              <span>SCROLL <b>APPROACH</b></span><i />
              <span>{entryAvailable ? 'E' : '—'} <b>{entryAvailable ? 'ENTER 4D FIELD' : 'APPROACH THE BLACK HOLE'}</b></span>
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
