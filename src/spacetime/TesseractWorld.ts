import * as THREE from 'three';
import { FlyControls } from 'three/addons/controls/FlyControls.js';

export type TesseractMetrics = {
  activation: number;
  gradient: number;
  loss: number;
};

type Edge = [number, number];

const bit = (value: number, axis: number) => (value >> axis) & 1;
const sign = (value: number, axis: number) => (bit(value, axis) ? 1 : -1);

function makeHypercubeVertices(): number[][] {
  return Array.from({ length: 16 }, (_, index) => [
    sign(index, 0),
    sign(index, 1),
    sign(index, 2),
    sign(index, 3),
  ]);
}

function makeHypercubeEdges(): Edge[] {
  const edges: Edge[] = [];
  for (let a = 0; a < 16; a += 1) {
    for (let b = a + 1; b < 16; b += 1) {
      const difference = a ^ b;
      if ((difference & (difference - 1)) === 0) edges.push([a, b]);
    }
  }
  return edges;
}

function makeCubeVertices(w: number): number[][] {
  return Array.from({ length: 8 }, (_, index) => [
    sign(index, 0),
    sign(index, 1),
    sign(index, 2),
    w,
  ]);
}

function makeCubeEdges(): Edge[] {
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

function rotate4D(
  point: number[],
  time: number,
  activation: number,
  gradient: number,
  loss: number,
): number[] {
  let output = [...point];
  output = rotatePlane(output, 0, 1, time * 0.11);
  output = rotatePlane(output, 1, 2, time * 0.075);
  output = rotatePlane(output, 0, 2, -time * 0.052);
  output = rotatePlane(output, 0, 3, time * 0.17 + activation * 0.42);
  output = rotatePlane(output, 1, 3, time * 0.12 + gradient * 0.62);
  output = rotatePlane(output, 2, 3, time * 0.085 - loss * 0.24);
  return output;
}

function project4D(point: number[], scale: number): THREE.Vector3 {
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
  readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 360);
  readonly controls: FlyControls;

  private readonly hypercubeVertices = makeHypercubeVertices();
  private readonly hypercubeEdges = makeHypercubeEdges();
  private readonly cubeVertices = Array.from({ length: 8 }, (_, index) => index);
  private readonly cubeEdges = makeCubeEdges();
  private readonly dummy = new THREE.Object3D();
  private readonly start = new THREE.Vector3();
  private readonly end = new THREE.Vector3();
  private readonly edgeGeometry = new THREE.CylinderGeometry(0.012, 0.012, 1, 7, 1, false);
  private readonly vertexGeometry = new THREE.IcosahedronGeometry(0.055, 1);
  private readonly edgeMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    toneMapped: false,
  });
  private readonly vertexMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });
  private readonly centralEdges: THREE.InstancedMesh;
  private readonly temporalEdges: THREE.InstancedMesh;
  private readonly centralVertices: THREE.InstancedMesh;
  private readonly temporalVertices: THREE.InstancedMesh;
  private readonly starfield: THREE.Points;
  private readonly sliceCount = 19;
  private readonly temporalDepth = 6.2;
  private readonly centralEdgeColors: THREE.Color[] = [];
  private readonly temporalEdgeColors: THREE.Color[] = [];
  private readonly color = new THREE.Color();
  private readonly cold = new THREE.Color(0x71b4c7);
  private readonly warm = new THREE.Color(0xd2a16b);
  private readonly white = new THREE.Color(0xe3e8e5);
  private readonly dark = new THREE.Color(0x233b4b);
  private readonly sliceValue: number[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.scene.background = new THREE.Color(0x01040a);
    this.scene.fog = new THREE.FogExp2(0x030713, 0.0055);
    this.camera.position.set(0, 1.2, 57);
    this.camera.lookAt(0, 0, 0);

    const ambient = new THREE.AmbientLight(0x526a8a, 0.65);
    const key = new THREE.PointLight(0x7db8c8, 120, 120, 1.8);
    key.position.set(-10, 14, 12);
    const amber = new THREE.PointLight(0xd09a60, 76, 95, 1.6);
    amber.position.set(12, -8, -22);
    this.scene.add(ambient, key, amber);

    this.centralEdges = new THREE.InstancedMesh(
      this.edgeGeometry,
      this.edgeMaterial,
      this.hypercubeEdges.length,
    );
    this.centralEdges.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.hypercubeEdges.forEach(([a, b], index) => {
      const isWEdge = (a ^ b) === 8;
      this.color.copy(isWEdge ? this.warm : this.cold);
      this.centralEdges.setColorAt(index, this.color);
      this.centralEdgeColors.push(this.color.clone());
    });
    this.scene.add(this.centralEdges);

    this.centralVertices = new THREE.InstancedMesh(
      this.vertexGeometry,
      this.vertexMaterial,
      this.hypercubeVertices.length,
    );
    this.centralVertices.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.hypercubeVertices.forEach((vertex, index) => {
      this.color.copy(vertex[3] > 0 ? this.warm : this.cold);
      this.centralVertices.setColorAt(index, this.color);
    });
    this.scene.add(this.centralVertices);

    const temporalEdgeCount = this.sliceCount * this.cubeEdges.length;
    this.temporalEdges = new THREE.InstancedMesh(
      this.edgeGeometry,
      this.edgeMaterial,
      temporalEdgeCount,
    );
    this.temporalEdges.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.temporalEdges.instanceColor!.setUsage(THREE.DynamicDrawUsage);

    for (let slice = 0; slice < this.sliceCount; slice += 1) {
      const value = (slice / (this.sliceCount - 1)) * 2 - 1;
      this.sliceValue.push(value);
      const temporalHue = new THREE.Color().setHSL(0.53 + value * 0.07, 0.46, 0.58);
      for (let edge = 0; edge < this.cubeEdges.length; edge += 1) {
        this.temporalEdges.setColorAt(slice * this.cubeEdges.length + edge, temporalHue);
        this.temporalEdgeColors.push(temporalHue.clone());
      }
    }
    this.scene.add(this.temporalEdges);

    this.temporalVertices = new THREE.InstancedMesh(
      this.vertexGeometry,
      this.vertexMaterial,
      this.sliceCount * this.cubeVertices.length,
    );
    this.temporalVertices.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let slice = 0; slice < this.sliceCount; slice += 1) {
      for (let vertex = 0; vertex < 8; vertex += 1) {
        this.temporalVertices.setColorAt(
          slice * 8 + vertex,
          new THREE.Color().setHSL(0.53 + this.sliceValue[slice] * 0.07, 0.4, 0.56),
        );
      }
    }
    this.scene.add(this.temporalVertices);

    const starCount = 3200;
    const starPositions = new Float32Array(starCount * 3);
    let seed = 9091;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let index = 0; index < starCount; index += 1) {
      starPositions[index * 3] = (random() - 0.5) * 170;
      starPositions[index * 3 + 1] = (random() - 0.5) * 100;
      starPositions[index * 3 + 2] = (random() - 0.5) * 160;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMaterial = new THREE.PointsMaterial({
      color: 0x9cb8c8,
      size: 0.035,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.starfield = new THREE.Points(starGeometry, starMaterial);
    this.starfield.frustumCulled = false;
    this.scene.add(this.starfield);

    this.controls = new FlyControls(this.camera, canvas);
    this.controls.movementSpeed = 13;
    this.controls.rollSpeed = 0.045;
    this.controls.dragToLook = true;
    this.controls.autoForward = false;
    this.controls.enabled = true;
  }

  update(elapsed: number, timeSlice: number, metrics: TesseractMetrics) {
    const activation = Math.max(0, Math.min(1, metrics.activation));
    const gradient = Math.max(0, Math.min(1, metrics.gradient));
    const loss = Math.max(0, Math.min(1, metrics.loss));
    const time = elapsed;

    const centralPositions = this.hypercubeVertices.map((vertex) => {
      const rotated = rotate4D(vertex, time, activation, gradient, loss);
      return project4D(rotated, 2.35);
    });

    this.hypercubeEdges.forEach(([a, b], index) => {
      setCylinderBetween(this.dummy, centralPositions[a], centralPositions[b], 1);
      this.centralEdges.setMatrixAt(index, this.dummy.matrix);
    });

    this.hypercubeVertices.forEach((vertex, index) => {
      const position = centralPositions[index];
      this.dummy.position.copy(position);
      this.dummy.scale.setScalar(0.8 + activation * 0.42 + (vertex[3] > 0 ? gradient * 0.18 : 0));
      this.dummy.updateMatrix();
      this.centralVertices.setMatrixAt(index, this.dummy.matrix);
    });

    for (let slice = 0; slice < this.sliceCount; slice += 1) {
      const w = this.sliceValue[slice];
      const baseVertices = makeCubeVertices(w);
      const zOffset = (slice - (this.sliceCount - 1) / 2) * this.temporalDepth;
      const distanceFromSelected = Math.abs(w - timeSlice);
      const emphasis = Math.exp(-distanceFromSelected * 2.35);
      const projected = baseVertices.map((vertex) => {
        const rotated = rotate4D(vertex, time, activation, gradient, loss);
        const point = project4D(rotated, 2.05);
        point.z += zOffset;
        return point;
      });

      this.cubeEdges.forEach(([a, b], edgeIndex) => {
        const instance = slice * this.cubeEdges.length + edgeIndex;
        setCylinderBetween(this.dummy, projected[a], projected[b], 1);
        this.dummy.scale.multiplyScalar(0.82 + emphasis * 0.32);
        this.dummy.updateMatrix();
        this.temporalEdges.setMatrixAt(instance, this.dummy.matrix);

        this.color.copy(this.dark).lerp(this.cold, 0.28 + emphasis * 0.55);
        this.color.lerp(this.warm, (w + 1) * 0.08 + emphasis * 0.12);
        this.color.multiplyScalar(0.58 + emphasis * 1.2);
        this.temporalEdges.setColorAt(instance, this.color);
      });

      projected.forEach((position, vertex) => {
        const instance = slice * 8 + vertex;
        this.dummy.position.copy(position);
        this.dummy.scale.setScalar(0.55 + emphasis * 0.72);
        this.dummy.updateMatrix();
        this.temporalVertices.setMatrixAt(instance, this.dummy.matrix);
        this.color.copy(this.cold).lerp(this.warm, (w + 1) * 0.18 + emphasis * 0.2);
        this.color.multiplyScalar(0.38 + emphasis * 0.95);
        this.temporalVertices.setColorAt(instance, this.color);
      });
    }

    this.centralEdges.instanceMatrix.needsUpdate = true;
    if (this.centralEdges.instanceColor) this.centralEdges.instanceColor.needsUpdate = true;
    this.centralVertices.instanceMatrix.needsUpdate = true;
    if (this.centralVertices.instanceColor) this.centralVertices.instanceColor.needsUpdate = true;
    this.temporalEdges.instanceMatrix.needsUpdate = true;
    if (this.temporalEdges.instanceColor) this.temporalEdges.instanceColor.needsUpdate = true;
    this.temporalVertices.instanceMatrix.needsUpdate = true;
    if (this.temporalVertices.instanceColor) this.temporalVertices.instanceColor.needsUpdate = true;

    this.starfield.rotation.y = elapsed * 0.0015;
    this.starfield.rotation.x = Math.sin(elapsed * 0.04) * 0.015;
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
    this.centralEdges.dispose();
    this.centralVertices.dispose();
    this.temporalEdges.dispose();
    this.temporalVertices.dispose();
    this.starfield.geometry.dispose();
    (this.starfield.material as THREE.Material).dispose();
  }
}
