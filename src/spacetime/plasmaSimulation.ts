const TAU = Math.PI * 2;

/**
 * Reduced periodic two-dimensional incompressible resistive-MHD disk patch.
 *
 * The model evolves vorticity and magnetic vector potential on a periodic
 * local disk patch with a smooth periodic background shear. Density and
 * electron temperature are advected passive scalars with diffusion/cooling. It is not a global or general-relativistic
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
          // With u=(dψ/dy,-dψ/dx), physical vorticity is -∇²ψ.
          next[index] = 0.25 * (neighbors + dx2 * this.vorticity[index]);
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

        this.velocityX[index] = psiDy;
        // Smooth periodic shear avoids an artificial velocity jump at the
        // local patch's periodic x boundary.
        this.velocityY[index] = -psiDx - 0.72 * Math.sin(TAU * x / n);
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

        const omegaGradX = (this.vorticity[right] - this.vorticity[left]) * inverseTwoDx;
        const omegaGradY = (this.vorticity[up] - this.vorticity[down]) * inverseTwoDx;
        const currentGradX = (this.current[right] - this.current[left]) * inverseTwoDx;
        const currentGradY = (this.current[up] - this.current[down]) * inverseTwoDx;
        const aGradX = (this.vectorPotential[right] - this.vectorPotential[left]) * inverseTwoDx;
        const aGradY = (this.vectorPotential[up] - this.vectorPotential[down]) * inverseTwoDx;
        const densityGradX = (this.density[right] - this.density[left]) * inverseTwoDx;
        const densityGradY = (this.density[up] - this.density[down]) * inverseTwoDx;
        const temperatureGradX = (this.temperature[right] - this.temperature[left]) * inverseTwoDx;
        const temperatureGradY = (this.temperature[up] - this.temperature[down]) * inverseTwoDx;

        const lapOmega = (
          this.vorticity[left] + this.vorticity[right]
          + this.vorticity[down] + this.vorticity[up] - 4 * this.vorticity[index]
        ) * inverseDx2;
        const lapA = (
          this.vectorPotential[left] + this.vectorPotential[right]
          + this.vectorPotential[down] + this.vectorPotential[up]
          - 4 * this.vectorPotential[index]
        ) * inverseDx2;
        const lapDensity = (
          this.density[left] + this.density[right]
          + this.density[down] + this.density[up] - 4 * this.density[index]
        ) * inverseDx2;
        const lapTemperature = (
          this.temperature[left] + this.temperature[right]
          + this.temperature[down] + this.temperature[up] - 4 * this.temperature[index]
        ) * inverseDx2;

        const vx = this.velocityX[index];
        const vy = this.velocityY[index];
        const bx = this.magneticX[index];
        const by = this.magneticY[index];
        const advectionOmega = vx * omegaGradX + vy * omegaGradY;
        const lorentzCurl = bx * currentGradX + by * currentGradY;
        const forcing = 0.16 * Math.sin(TAU * 2 * x / n)
          * Math.cos(TAU * 3 * y / n + this.time * 0.55);
        this.vorticityNext[index] = clamp(
          this.vorticity[index] + dt * (
            -advectionOmega + lorentzCurl + viscosity * lapOmega + forcing
          ),
          -36,
          36,
        );

        const advectionA = vx * aGradX + vy * aGradY;
        this.vectorPotentialNext[index] = clamp(
          this.vectorPotential[index] + dt * (-advectionA + resistivity * lapA),
          -1.5,
          1.5,
        );

        const advectionDensity = vx * densityGradX + vy * densityGradY;
        this.densityNext[index] = clamp(
          this.density[index] + dt * (-advectionDensity + scalarDiffusion * lapDensity),
          0.22,
          2.5,
        );

        const advectionTemperature = vx * temperatureGradX + vy * temperatureGradY;
        const radialEquilibrium = 1.0 + 0.13 * Math.sin(TAU * x / n);
        this.temperatureNext[index] = clamp(
          this.temperature[index] + dt * (
            -advectionTemperature + scalarDiffusion * lapTemperature
            - coolingRate * (this.temperature[index] - radialEquilibrium)
          ),
          0.28,
          2.0,
        );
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
