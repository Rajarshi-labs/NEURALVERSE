# Roadmap

This roadmap separates capabilities already present in the repository from work that still requires implementation or validation. A checked item describes code that exists; it does not imply that every result has been visually or scientifically validated.

## Implemented

- [x] WebGL 2 application shell and two-phase scene controller.
- [x] Kerr black-hole shader with Carter-separated radial and polar geodesic integration.
- [x] Spin-dependent outer horizon and prograde ISCO.
- [x] Repeated equatorial crossings for a finite set of higher-order lensed disk images.
- [x] Reduced periodic 2D resistive-MHD disk-patch model coupled to the shader's emission model.
- [x] Camera orbit, approach/retreat, fullscreen, and rendering presets.
- [x] Live Kerr spin, inclination, and observer-distance controls; computed horizon/ISCO readouts; disk-radiance and higher-order image-gain controls; and face-on/cinematic/edge-on camera presets.
- [x] Higher-contrast ray-traced disk emission with a time-varying inner-rim contribution and restrained cinematic bloom.
- [x] Tesseract topology: 16 vertices, 32 edges, 24 square 2-faces, and 8 cubic cells.
- [x] Six independently adjustable 4D coordinate-plane rotations, perspective projection, fixed-W projected cube, hypersphere cross-section, and separate T timeline.
- [x] Visibility controls for vertices, edges, 2-faces, and the W-slice geometry, with pure, dual-rotation, and spacetime-twist presets.
- [x] On-demand science notes, model-limit explanations, projected X/Y/Z/W coordinate axes, and validated browser-local save/restore for visualization presets.
- [x] Unit tests for numerical helpers, plasma evolution, render sizing, camera smoothing, and tesseract geometry.
- [x] GitHub Actions checks for shader validation, TypeScript, unit tests, and a production build.
- [x] Pause the render loop on WebGL context loss and resume after the browser restores the context (runtime restoration testing remains outstanding).

## Validation and hardening

- [ ] Compare representative Kerr ray paths with independent reference solutions over documented parameter ranges.
- [ ] Perform browser-level visual inspection on current Chrome and Edge releases.
- [ ] Measure frame time, GPU memory, and thermal behaviour on defined hardware at each quality preset.
- [ ] Test WebGL context loss and restoration.
- [ ] Add browser automation for scene transitions, camera input, W/T controls, and keyboard navigation.
- [ ] Review keyboard accessibility, focus visibility, and reduced-motion behaviour.
- [ ] Document a tested browser/GPU compatibility matrix.

## Research and future directions

- [ ] Explore a global 3D GRMHD accretion-flow pipeline coupled to relativistic radiative transfer.
- [ ] Investigate polarized radiative transfer and Faraday effects.
- [ ] Independently compare the configurable observer inclination and black-hole spin image outputs with reference renderers.
- [ ] Explore additional 4D slicing and projection methods beyond the current fixed-W view.
- [ ] Evaluate WebGPU only after a measured WebGL 2 baseline and a shader-parity plan.
