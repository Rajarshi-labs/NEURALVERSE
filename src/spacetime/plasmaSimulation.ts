const TAU = Math.PI * 2;

/**
 * Reduced two-dimensional incompressible resistive-MHD shearing box.
 *
 * The model evolves vorticity and magnetic vector potential on a periodic
 * local disk patch. Density and electron temperature are advected passive
 * scalars with diffusion/cooling. It is not a global or general-relativistic
 * MHD solver; it supplies time-dependent magnetofluid structure to the Kerr
 * renderer's semi-analytic emission model.
 */
export class ShearingBoxMHD {
  readonly size: number;
  private readonly dx: number;
  private time = 0;

  private vorticity: Float32Array;
  private vorticityNext: Float32Array;
  private streamFunction: Float32Array;
  private streamScratch: Float32Array;
  private vectorPotential: Float32Array;
  private vectorPotentialNext: Float32Array;
  private density: Float32Array;
  private densityNext: Float32Array;
  private temperature: Float32Array;
  private temperatureNext: Float32Array;

  private velocityX: Float32Array;
  private velocityY: Float32Array;
  private magneticX: Float32Array;
  private magneticY: Float32Array;
  private current: Float32Array;
  private textureData: Uint8Array;

  constructor(size = 64) {
    if (!Number.isInteger(size) || size < 16 || size > 256) {
      throw new RangeError('Shearing-box grid size must be an integer from 16 to 256.');
    }
    this.size = size;
    this.dx = 1 / size;
    const count = size * size;

    this.vorticity = new Float32Array(count);
    this.vorticityNext = new Float32Array(count);
    this.streamFunction = new Float32Array(count);
    this.streamScratch = new Float32Array(count);
    this.vectorPotential = new Float32Array(count);
    this.vectorPotentialNext = new Float32Array(count);
    this.density = new Float32Array(count);
    this.densityNext = new Float32Array(count);
    this.temperature = new Float32Array(count);
    this.temperatureNext = new Float32Array(count);
    this.velocityX = new Float32Array(count);
    this.velocityY = new Float32Array(count);
    this.magneticX = new Float32Array(count);
    this.magneticY = new Float32Array(count);
    this.current = new Float32Array(count);
    this.textureData = new Uint8Array(count * 4);

    this.initializeFields();
    this.solveStreamFunction();
    this.deriveVelocityAndMagneticField();
    this.encodeTexture();
  }

  /** Advance the local magnetofluid by a bounded elapsed time. */
  step(deltaSeconds: number): Uint8Array {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
      return this.textureData;
    }
    const elapsed = Math.min(deltaSeconds, 0.05);
    const substeps = Math.max(1, Math.ceil(elapsed / 0.004));
    const dt = elapsed / substeps;

    for (let substep = 0; substep < substeps; substep += 1) {
      this.solveStreamFunction();
      this.deriveVelocityAndMagneticField();
      this.advanceFields(dt);
      this.time += dt;
    }

    this.solveStreamFunction();
    this.deriveVelocityAndMagneticField();
    this.encodeTexture();
    return this.textureData;
  }

  /** Returns the RGBA8 simulation state, ready for a Three.js DataTexture. */
  getTextureData(): Uint8Array {
    return this.textureData;
  }

  private initializeFields(): void {
    const n = this.size;
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        const index = x + y * n;
        const rx = x / n;
        const py = y / n;
        const phaseA = TAU * (2 * rx + 3 * py);
        const phaseB = TAU * (3 * rx - 2 * py);

        this.vorticity[index] = 3.2 * Math.sin(TAU * 2 * rx) * Math.sin(TAU * 3 * py)
          + 1.15 * Math.cos(TAU * 3 * rx + TAU * py);
        this.vectorPotential[index] = 0.055 * Math.sin(phaseA)
          + 0.028 * Math.cos(phaseB);
        this.density[index] = 1.0 + 0.18 * Math.cos(TAU * rx * 2)
          + 0.08 * Math.sin(TAU * py * 3);
        this.temperature[index] = 1.0 + 0.14 * Math.sin(TAU * rx)
          + 0.06 * Math.cos(TAU * py * 2);
      }
    }
  }

  private index(x: number, y: number): number {
    const n = this.size;
    const wrappedX = (x + n) % n;
    const wrappedY = (y + n) % n;
    return wrappedX + wrappedY * n;
  }

  private solveStreamFunction(): void {
    const n = this.size;
    const dx2 = this.dx * this.dx;
    let current = this.streamFunction;
    let next = this.streamScratch;

    // Jacobi solution of ∇²ψ = ω; the periodic streamfunction gives
    // divergence-free in-plane velocities for the local shearing patch.
    for (let iteration = 0; iteration < 18; iteration += 1) {
      for (let y = 0; y < n; y += 1) {
        for (let x = 0; x < n; x += 1) {
          const index = this.index(x, y);
          const neighbors = current[this.index(x - 1, y)]
            + current[this.index(x + 1, y)]
            + current[this.index(x, y - 1)]
            + current[this.index(x, y + 1)];
          next[index] = 0.25 * (neighbors - dx2 * this.vorticity[index]);
        }
      }
      const swap = current;
      current = next;
      next = swap;
    }
    this.streamFunction = current;
    this.streamScratch = next;
  }

  private deriveVelocityAndMagneticField(): void {
    const n = this.size;
    const inverseTwoDx = 0.5 / this.dx;
    const inverseDx2 = 1 / (this.dx * this.dx);

    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        const index = this.index(x, y);
        const left = this.index(x - 1, y);
        const right = this.index(x + 1, y);
        const down = this.index(x, y - 1);
        const up = this.index(x, y + 1);

        const psiDx = (this.streamFunction[right] - this.streamFunction[left]) * inverseTwoDx;
        const psiDy = (this.streamFunction[up] - this.streamFunction[down]) * inverseTwoDx;
        const aDx = (this.vectorPotential[right] - this.vectorPotential[left]) * inverseTwoDx;
        const aDy = (this.vectorPotential[up] - this.vectorPotential[down]) * inverseTwoDx;
        const lapA = (
          this.vectorPotential[left] + this.vectorPotential[right]
          + this.vectorPotential[down] + this.vectorPotential[up]
          - 4 * this.vectorPotential[index]
        ) * inverseDx2;

        const radialCoordinate = (x + 0.5) / n - 0.5;
        this.velocityX[index] = psiDy;
        this.velocityY[index] = -psiDx - 0.72 * radialCoordinate;
        this.magneticX[index] = aDy;
        this.magneticY[index] = -aDx;
        this.current[index] = -lapA;
      }
    }
  }

  private advanceFields(dt: number): void {
    const n = this.size;
    const inverseTwoDx = 0.5 / this.dx;
    const inverseDx2 = 1 / (this.dx * this.dx);
    const viscosity = 0.0011;
    const resistivity = 0.00075;
    const scalarDiffusion = 0.00085;
    const coolingRate = 0.12;

    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        const index = this.index(x, y);
        const left = this.index(x - 1, y);
        const right = this.index(x + 1, y);
        const down = this.index(x, y - 1);
        const up = this.index(x, y + 1);

        const grad = (field: Float32Array) => ({
          x: (field[right] - field[left]) * inverseTwoDx,
          y: (field[up] - field[down]) * inverseTwoDx,
        });
        const lap = (field: Float32Array) => (
          field[left] + field[right] + field[down] + field[up] - 4 * field[index]
        ) * inverseDx2;

        const omegaGrad = grad(this.vorticity);
        const currentGrad = grad(this.current);
        const aGrad = grad(this.vectorPotential);
        const densityGrad = grad(this.density);
        const temperatureGrad = grad(this.temperature);

        const vx = this.velocityX[index];
        const vy = this.velocityY[index];
        const bx = this.magneticX[index];
        const by = this.magneticY[index];
        const advectionOmega = vx * omegaGrad.x + vy * omegaGrad.y;
        const lorentzCurl = bx * currentGrad.x + by * currentGrad.y;
        const forcing = 0.16 * Math.sin(TAU * 2 * x / n)
          * Math.cos(TAU * 3 * y / n + this.time * 0.55);
        const nextOmega = this.vorticity[index] + dt * (
          -advectionOmega + lorentzCurl + viscosity * lap(this.vorticity) + forcing
        );
        this.vorticityNext[index] = clamp(nextOmega, -36, 36);

        const advectionA = vx * aGrad.x + vy * aGrad.y;
        const nextA = this.vectorPotential[index] + dt * (
          -advectionA + resistivity * lap(this.vectorPotential)
        );
        this.vectorPotentialNext[index] = clamp(nextA, -1.5, 1.5);

        const advectionDensity = vx * densityGrad.x + vy * densityGrad.y;
        const nextDensity = this.density[index] + dt * (
          -advectionDensity + scalarDiffusion * lap(this.density)
        );
        this.densityNext[index] = clamp(nextDensity, 0.22, 2.5);

        const advectionTemperature = vx * temperatureGrad.x + vy * temperatureGrad.y;
        const radialEquilibrium = 1.0 + 0.13 * Math.sin(TAU * x / n);
        const nextTemperature = this.temperature[index] + dt * (
          -advectionTemperature
          + scalarDiffusion * lap(this.temperature)
          - coolingRate * (this.temperature[index] - radialEquilibrium)
        );
        this.temperatureNext[index] = clamp(nextTemperature, 0.28, 2.0);
      }
    }

    this.swap('vorticity');
    this.swap('vectorPotential');
    this.swap('density');
    this.swap('temperature');
  }

  private swap(field: 'vorticity' | 'vectorPotential' | 'density' | 'temperature'): void {
    if (field === 'vorticity') {
      const old = this.vorticity;
      this.vorticity = this.vorticityNext;
      this.vorticityNext = old;
    } else if (field === 'vectorPotential') {
      const old = this.vectorPotential;
      this.vectorPotential = this.vectorPotentialNext;
      this.vectorPotentialNext = old;
    } else if (field === 'density') {
      const old = this.density;
      this.density = this.densityNext;
      this.densityNext = old;
    } else {
      const old = this.temperature;
      this.temperature = this.temperatureNext;
      this.temperatureNext = old;
    }
  }

  private encodeTexture(): void {
    const n = this.size;
    for (let index = 0; index < n * n; index += 1) {
      const density = clamp(this.density[index] / 2.5, 0, 1);
      const temperature = clamp(this.temperature[index] / 2.0, 0, 1);
      const magneticStrength = clamp(
        Math.hypot(this.magneticX[index], this.magneticY[index]) / 1.15,
        0,
        1,
      );
      const currentStrength = clamp(Math.abs(this.current[index]) / 32, 0, 1);
      const offset = index * 4;
      this.textureData[offset] = Math.round(density * 255);
      this.textureData[offset + 1] = Math.round(temperature * 255);
      this.textureData[offset + 2] = Math.round(magneticStrength * 255);
      this.textureData[offset + 3] = Math.round(currentStrength * 255);
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
