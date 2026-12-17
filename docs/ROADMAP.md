# Roadmap

## Current release candidate: spacetime experience

- [x] Dedicated `spacetime-experience` branch; preserve `main` as the baseline.
- [x] Full-screen WebGL 2 scene controller and phase switching.
- [x] GLSL black-hole ray-integration approximation.
- [x] Procedural accretion-disk shading, starfield, and photon-sphere glow approximation.
- [x] Interruptible observer approach, orbit, and approach/retreat controls.
- [x] Four-dimensional hypercube topology: 16 vertices, 32 edges, and 8 cubic cells.
- [x] Six 4D plane rotations and perspective projection.
- [x] Interactive W-coordinate cross-section and separate T timeline.
- [x] Free-flight camera, scene transitions, and fullscreen controls.
- [x] Unit tests for tesseract topology, 4D rotations, projection, and hypersphere slices.
- [x] GLSL syntax validation, TypeScript checking, unit tests, and production build in GitHub Actions.
- [ ] Browser-level WebGL shader compilation and visual inspection on the release candidate.
- [ ] Performance, memory, and thermal profiling on the target RTX 3050 laptop.
- [ ] WebGL context-loss and restoration testing.
- [ ] Accessibility and reduced-motion review of all scene transitions.

## Next hardening steps

- [ ] Add measured adaptive render scaling.
- [ ] Compare the central-force approximation against reference Schwarzschild null-geodesic trajectories.
- [ ] Add automated browser tests for orbit, scene transitions, W-slice controls, and keyboard navigation.
- [ ] Profile frame time, memory use, and thermals across desktop and lower-end devices.
- [ ] Add a documented browser/GPU compatibility matrix.

## Later research and creative extensions

- [ ] Optional Kerr metric with an explicit spin parameter, after independent numerical validation.
- [ ] More physically grounded accretion-disk emission and redshift treatment.
- [ ] Configurable 4D transformations, slicing planes, and projection types.
- [ ] Revisit the earlier neural-network workspace as a separate, explicitly integrated experience if it becomes part of the product scope.
- [ ] Consider WebGPU only after a measured WebGL 2 baseline and a shader-parity plan.
