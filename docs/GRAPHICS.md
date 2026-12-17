# Graphics and numerical methods

## Black-hole environment

The black-hole environment uses Three.js `WebGLRenderer` with a GLSL 3.0 full-screen fragment shader. Each fragment constructs an observer ray and estimates its impact parameter. Rays outside the strong-lensing region can take a direct procedural-sky path; other rays are numerically advanced through a Schwarzschild-inspired central-force approximation.

The shader includes:

- Bounded numerical path integration.
- A capture threshold near the approximate event horizon.
- Accretion-disk intersection and procedural emission.
- A photon-sphere glow approximation.
- Procedural starfield and nebula background.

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
