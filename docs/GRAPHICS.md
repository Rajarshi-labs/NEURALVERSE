# Graphics and numerical methods

## Current branch renderer

The black-hole environment uses Three.js `WebGLRenderer` with a GLSL 3.0 full-screen fragment shader. Each fragment constructs an observer ray and estimates its impact parameter. Rays outside the strong-lensing region take a direct procedural-sky path; other rays are numerically advanced through a Schwarzschild-inspired central-force approximation and shade an accretion-disk crossing, capture region or lensed sky direction. An interruptible camera approach and a short fade-to-black scene transition provide the guided journey.

The shader currently includes:
- RK4-style path integration with a fixed step length and bounded iteration count.
- A capture threshold near the approximate event horizon.
- Accretion-disk intersection and procedural emission.
- A photon-sphere glow approximation.
- Procedural starfield and nebula background.
- Model-derived activation, gradient, loss and training uniforms.

The tesseract environment uses actual four-dimensional coordinates and rotations in all six coordinate planes, followed by perspective projection into 3D. The W corridor is a sampled sequence of 3D cross-sections. It is not a physical fourth spatial dimension exposed by the monitor.

## Scientific limitations

- The black-hole model is Schwarzschild-inspired and assumes a static, spherically symmetric central mass.
- It is not a Kerr black hole solver and does not model black-hole spin.
- It is not the proprietary DNGR renderer used for Interstellar.
- The accretion disk is procedural shading at a ray-plane intersection, not a complete physical radiative-transfer simulation.
- The tesseract's W-slice corridor is an authored spatial arrangement of 4D cross-sections. The W coordinate is mathematically real in the model, but its interpretation as time is a visualization convention.

## Performance policy

- Keep ray-tracing resolution capped and profile on the target GPU.
- Tune ray step count and shader arithmetic against measured frame time, not guesswork.
- Use instancing/buffered geometry for the repeated tesseract structure.
- Avoid per-frame unbounded allocations.
- Dispose renderer resources, geometry, materials, controls, observers and event listeners.
- Add dynamic resolution only after a measured frame-time feedback loop is implemented.
- Do not promise a fixed FPS or VRAM budget until measured on defined hardware.

## Verification policy

TypeScript checking and a Vite production build do not validate runtime GLSL compilation or GPU output. A full release needs manual shader compilation, visual review, WebGL context-loss testing and performance/thermal measurement on the target laptop and a lower-end device.
