# Graphics and numerical methods

## Black-hole environment

The black-hole environment uses Three.js `WebGLRenderer` with a GLSL 3.0 full-screen fragment shader. Each fragment constructs an observer ray and estimates its impact parameter. Rays outside the strong-lensing region can take a direct procedural-sky path; other rays are numerically advanced through a Schwarzschild-inspired central-force approximation.

The shader includes:

- A bounded 128-iteration ray trace with a smoothly varying integration step.
- A cached angular-momentum invariant for the central-force approximation.
- A midpoint integrator in the weak field and a four-stage integrator near the strong-field region.
- A capture threshold near the approximate event horizon.
- Accretion-disk intersection, interpolated crossing direction, and procedural emission.
- Photon-ring and corona falloff derived from the closest approach to their target radii.
- Procedural starfield and nebula background.

The adaptive integration reduces repeated force evaluations on weak-field rays while retaining the higher-cost path integration around the photon sphere. It is a rendering optimization, not a claim that the shader is an exact null-geodesic solver.

The output is a real-time visual approximation. It is not a full general-relativity solver, Kerr model, physically complete accretion-disk simulation, or a reproduction of the film's DNGR renderer.

## Four-dimensional environment

The tesseract is defined in four coordinates and rotated across all six coordinate planes: XY, XZ, XW, YZ, YW, and ZW. The transformed points are projected into 3D.

A unit 4D hypersphere satisfies:

`x² + y² + z² + w² = 1`

At a fixed W-coordinate, the visible 3D cross-section has radius:

`r(w) = sqrt(1 - w²)`

T is a separate parameter controlling the selected geometric state. The displayed corridor, projection, and cross-section are visualization methods; they do not make a fourth spatial direction directly visible to a physical display.

## Performance policy

- Keep ray-tracing resolution bounded and profile on real hardware.
- Tune integration steps and shader arithmetic against measured frame time.
- Use buffered or instanced geometry for repeated structures.
- Avoid unbounded per-frame allocations.
- Dispose renderer resources, geometry, materials, controls, observers, and event listeners.
- Do not promise a fixed FPS or VRAM budget until measured on defined hardware.

## Verification policy

The repository's validation pipeline runs `glslangValidator` on extracted named and inline GLSL shader pairs, then performs TypeScript checking, unit tests, and a Vite production build.

The GLSL validator checks shader syntax in its own compiler environment. It does not replace runtime compilation in the target browser, WebGL driver compatibility testing, visual review, context-loss testing, or performance/thermal measurement.
