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
  output = rotatePlane(output, 0, 1, time * 0.11);
  output = rotatePlane(output, 1, 2, time * 0.075);
  output = rotatePlane(output, 0, 2, -time * 0.052);
  output = rotatePlane(output, 0, 3, time * 0.17 + xwPhase * 0.42);
  output = rotatePlane(output, 1, 3, time * 0.12 + ywPhase * 0.62);
  output = rotatePlane(output, 2, 3, time * 0.085 - zwPhase * 0.24);
  return output;
}

export function project4D(point: number[], scale: number): THREE.Vector3 {
  const eyeW = 4.4;
  const denominator = Math.max(0.72, eyeW - point[3]);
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
  geometryLengthScale = 1,
) {
  const direction = end.clone().sub(start);
  const length = Math.max(0.001, direction.length());
  dummy.position.copy(start).add(end).multiplyScalar(0.5);
  dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  dummy.scale.set(1, length * geometryLengthScale, 1);
  dummy.updateMatrix();
}

export class TesseractWorld {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(52, 1, 0.1, 320);
  readonly controls: FlyControls;

  private readonly cubeVertices = Array.from({ length: 8 }, (_, index) => index);
  private readonly cubeEdges = makeCubeEdges();
  private readonly dummy = new THREE.Object3D();
  private readonly edgeGeometry = new THREE.CylinderGeometry(0.007, 0.007, 1, 7, 1, false);
  private readonly vertexGeometry = new THREE.SphereGeometry(0.038, 12, 12);
  private readonly edgeMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });
  private readonly vertexMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });
  private readonly temporalEdges: THREE.InstancedMesh;
  private readonly temporalVertices: THREE.InstancedMesh;
  private readonly temporalLinks: THREE.InstancedMesh;
  private readonly starfield: THREE.Points;
  private readonly terminal: THREE.Group;
  private readonly sliceCount = 15;
  private readonly temporalDepth = 9.5;
  private readonly color = new THREE.Color();
  private readonly cold = new THREE.Color(0x477b91);
  private readonly warm = new THREE.Color(0xd5b78e);
  private readonly deep = new THREE.Color(0x142b3a);
  private readonly sliceValue: number[] = [];
  private readonly sliceBaseVertices: number[][][] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.scene.background = new THREE.Color(0x01040a);
    this.scene.fog = new THREE.FogExp2(0x030813, 0.0017);

    // The viewer starts outside the first portal and looks down the corridor.
    this.camera.position.set(0, 0.25, 8);
    this.camera.lookAt(0, 0, -165);

    const ambient = new THREE.AmbientLight(0x6b8293, 0.35);
    const farLight = new THREE.PointLight(0x91bdc8, 24, 110, 1.7);
    farLight.position.set(0, 0, -155);
    this.scene.add(ambient, farLight);

    const edgeCount = this.sliceCount * this.cubeEdges.length;
    this.temporalEdges = new THREE.InstancedMesh(this.edgeGeometry, this.edgeMaterial, edgeCount);
    this.temporalEdges.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.temporalVertices = new THREE.InstancedMesh(
      this.vertexGeometry,
      this.vertexMaterial,
      this.sliceCount * this.cubeVertices.length,
    );
    this.temporalVertices.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let slice = 0; slice < this.sliceCount; slice += 1) {
      const w = (slice / (this.sliceCount - 1)) * 2 - 1;
      this.sliceValue.push(w);
      this.sliceBaseVertices.push(makeCubeVertices(w));

      const depthFade = 1 - (slice / (this.sliceCount - 1)) * 0.48;
      for (let edge = 0; edge < this.cubeEdges.length; edge += 1) {
        const [a, b] = this.cubeEdges[edge];
        const axis = (a ^ b) === 1 ? 0 : (a ^ b) === 2 ? 1 : 2;
        const axisColor = axis === 0
          ? new THREE.Color(0x7294a3)
          : axis === 1
            ? new THREE.Color(0x4b8398)
            : new THREE.Color(0x9b8d7c);
        this.temporalEdges.setColorAt(slice * this.cubeEdges.length + edge, axisColor.multiplyScalar(depthFade));
      }
      for (let vertex = 0; vertex < 8; vertex += 1) {
        const vertexColor = new THREE.Color(0x9ec3ca).multiplyScalar(depthFade);
        this.temporalVertices.setColorAt(slice * 8 + vertex, vertexColor);
      }
    }

    if (this.temporalEdges.instanceColor) {
      this.temporalEdges.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    if (this.temporalVertices.instanceColor) {
      this.temporalVertices.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.scene.add(this.temporalEdges, this.temporalVertices);

    // Fine, low-contrast worldlines link matching vertices between adjacent W slices.
    const linkGeometry = new THREE.CylinderGeometry(0.0028, 0.0028, 1, 5, 1, false);
    const linkMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const linkCount = (this.sliceCount - 1) * 8;
    this.temporalLinks = new THREE.InstancedMesh(linkGeometry, linkMaterial, linkCount);
    this.temporalLinks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let slice = 0; slice < this.sliceCount - 1; slice += 1) {
      const depthFade = 0.78 - (slice / (this.sliceCount - 1)) * 0.42;
      for (let vertex = 0; vertex < 8; vertex += 1) {
        const linkColor = new THREE.Color(0x57889a).multiplyScalar(depthFade);
        this.temporalLinks.setColorAt(slice * 8 + vertex, linkColor);
      }
    }
    if (this.temporalLinks.instanceColor) {
      this.temporalLinks.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.scene.add(this.temporalLinks);

    // A small distant aperture gives the corridor a readable destination.
    this.terminal = new THREE.Group();
    this.terminal.position.set(0, 0, -155);
    const aperture = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.018, 8, 72),
      new THREE.MeshBasicMaterial({ color: 0xb9c9c2, toneMapped: false }),
    );
    aperture.scale.set(1, 0.82, 1);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xe6d1ad, toneMapped: false }),
    );
    core.position.z = -0.08;
    this.terminal.add(aperture, core);
    this.scene.add(this.terminal);

    const starCount = 2600;
    const starPositions = new Float32Array(starCount * 3);
    let seed = 24681;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let index = 0; index < starCount; index += 1) {
      starPositions[index * 3] = (random() - 0.5) * 190;
      starPositions[index * 3 + 1] = (random() - 0.5) * 120;
      starPositions[index * 3 + 2] = 12 - random() * 220;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMaterial = new THREE.PointsMaterial({
      color: 0x8ca9b7,
      size: 0.028,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.starfield = new THREE.Points(starGeometry, starMaterial);
    this.starfield.frustumCulled = false;
    this.scene.add(this.starfield);

    this.controls = new FlyControls(this.camera, canvas);
    this.controls.movementSpeed = 8;
    this.controls.rollSpeed = 0.022;
    this.controls.dragToLook = true;
    this.controls.autoForward = false;
    this.controls.enabled = false;
  }

  update(elapsed: number, timeSlice: number) {
    // Slow six-plane 4D rotation keeps the geometry legible while it changes.
    const time = elapsed * 0.24;
    const xwPhase = 0.10 + Math.sin(elapsed * 0.11) * 0.025;
    const ywPhase = 0.08 + Math.sin(elapsed * 0.095 + 1.2) * 0.022;
    const zwPhase = 0.06 + Math.sin(elapsed * 0.085 + 2.1) * 0.018;

    const projectedSlices: THREE.Vector3[][] = new Array(this.sliceCount);

    for (let slice = 0; slice < this.sliceCount; slice += 1) {
      const w = this.sliceValue[slice];
      const baseVertices = this.sliceBaseVertices[slice];
      const zOffset = -22 - slice * this.temporalDepth;
      const distanceFromSelected = Math.abs(w - timeSlice);
      const emphasis = Math.exp(-distanceFromSelected * 5.0);
      const depthFade = 1 - (slice / (this.sliceCount - 1)) * 0.52;

      const projected = baseVertices.map((vertex) => {
        const rotated = rotate4D(vertex, time, xwPhase, ywPhase, zwPhase);
        const point = project4D(rotated, 1.9);
        point.z += zOffset;
        return point;
      });
      projectedSlices[slice] = projected;

      this.cubeEdges.forEach(([a, b], edgeIndex) => {
        const instance = slice * this.cubeEdges.length + edgeIndex;
        setCylinderBetween(this.dummy, projected[a], projected[b], 1);
        const lineWidth = 0.78 + emphasis * 0.16;
        this.dummy.scale.x = lineWidth;
        this.dummy.scale.z = lineWidth;
        this.dummy.updateMatrix();
        this.temporalEdges.setMatrixAt(instance, this.dummy.matrix);

        this.color.copy(this.deep).lerp(this.cold, 0.52 + emphasis * 0.34);
        this.color.lerp(this.warm, emphasis * 0.38);
        this.color.multiplyScalar(depthFade * (0.70 + emphasis * 0.34));
        this.temporalEdges.setColorAt(instance, this.color);
      });

      projected.forEach((position, vertex) => {
        const instance = slice * 8 + vertex;
        this.dummy.position.copy(position);
        const pointSize = 0.55 + emphasis * 0.28;
        this.dummy.scale.setScalar(pointSize);
        this.dummy.updateMatrix();
        this.temporalVertices.setMatrixAt(instance, this.dummy.matrix);

        this.color.copy(this.cold).lerp(this.warm, emphasis * 0.52);
        this.color.multiplyScalar(depthFade * (0.72 + emphasis * 0.24));
        this.temporalVertices.setColorAt(instance, this.color);
      });
    }

    for (let slice = 0; slice < this.sliceCount - 1; slice += 1) {
      for (let vertex = 0; vertex < 8; vertex += 1) {
        const instance = slice * 8 + vertex;
        setCylinderBetween(this.dummy, projectedSlices[slice][vertex], projectedSlices[slice + 1][vertex], 1);
        this.dummy.scale.x = 0.46;
        this.dummy.scale.z = 0.46;
        this.dummy.updateMatrix();
        this.temporalLinks.setMatrixAt(instance, this.dummy.matrix);
      }
    }

    this.temporalEdges.instanceMatrix.needsUpdate = true;
    if (this.temporalEdges.instanceColor) this.temporalEdges.instanceColor.needsUpdate = true;
    this.temporalVertices.instanceMatrix.needsUpdate = true;
    if (this.temporalVertices.instanceColor) this.temporalVertices.instanceColor.needsUpdate = true;
    this.temporalLinks.instanceMatrix.needsUpdate = true;
    if (this.temporalLinks.instanceColor) this.temporalLinks.instanceColor.needsUpdate = true;

    this.starfield.rotation.y = elapsed * 0.00045;
    this.starfield.rotation.x = Math.sin(elapsed * 0.025) * 0.006;
    this.terminal.rotation.z = Math.sin(elapsed * 0.12) * 0.04;
  }

  resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.controls.dispose();
    this.edgeGeometry.dispose();
    this.vertexGeometry.dispose();
    this.edgeMaterial.dispose();
    this.vertexMaterial.dispose();
    this.temporalEdges.dispose();
    this.temporalVertices.dispose();
    this.temporalLinks.geometry.dispose();
    (this.temporalLinks.material as THREE.Material).dispose();
    this.temporalLinks.dispose();
    this.terminal.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        (object.material as THREE.Material).dispose();
      }
    });
    this.starfield.geometry.dispose();
    (this.starfield.material as THREE.Material).dispose();
  }
}
