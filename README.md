# NEURALVERSE

**An immersive, real-time visualization of a fourth spatial dimension and temporal evolution.**

NEURALVERSE is an original browser-based WebGL experience. It combines two related but mathematically distinct ideas in one navigable environment:

- **Spatial W:** an additional spatial coordinate beyond x, y and z.
- **Time T:** an independent coordinate selecting the state or moment in the evolution of the scene.

Together, the visualization explores a four-spatial-dimensional object evolving through time. This is a five-coordinate visualization model (x, y, z, w, t), not a claim that a fifth physical dimension has been experimentally established.

## Journey

### 1. The black-hole approach

A custom GLSL fragment shader renders a Schwarzschild-inspired black-hole scene:

- Gravitational light bending using real-time numerical ray integration.
- A dark capture shadow and a narrow photon-ring approximation.
- A procedural accretion disk with turbulent structure, temperature variation and directional brightness.
- A generated deep-space starfield and subtle nebular dust.
- A slow introductory camera move, followed by orbit and approach controls.

The renderer is an original scientific-fiction visualization. It is not a reproduction of *Interstellar*, its proprietary DNGR pipeline, or its exact shots. The black-hole field is a visual approximation, not a validated general-relativity solver or a full Kerr black-hole simulation.

### 2. The fourth spatial dimension

The spatial environment uses the mathematical structure of a tesseract and a hypersphere:

- A tesseract with 16 vertices, 32 edges and eight cubic cells.
- Independent rotations in all six 4D coordinate planes: XY, XZ, XW, YZ, YW and ZW.
- Perspective projection from four spatial coordinates into a three-dimensional scene.
- A 3D hypersphere cross-section whose radius follows \`r(w) = sqrt(1 - w*w)\` for a unit 4D hypersphere.
- A 72-step per-ray volumetric plasma integration, a separate atmospheric halo, procedural light shafts, sparse temporal echoes, dust and a deep-space field.
- An animated camera dive into the visible 3D hypersphere cross-section, with double-sided volume rendering and a one-click exit to the composed exterior view.

A screen cannot display a fourth spatial dimension directly. NEURALVERSE represents it through mathematically defined rotations, projections and cross-sections.

### 3. Time as a separate coordinate

Time is not treated as the W spatial axis. It is an independent event coordinate:

- A visible temporal worldline track surrounds the spatial object.
- Its cursor marks the selected event-time position.
- A timeline slider moves through past, present and future states.
- Play/pause controls animate the time coordinate.
- Scrubbing T deterministically changes the projected 4D object's orientation and hypersphere state while W independently controls its spatial cross-section.
- Pausing T freezes the main geometric pose and temporal cursor; slower ambient plasma and background motion continue.
- A 4.8-second eased camera entrance and a longer eased fade make the transition feel like entering the scene rather than switching views.

This is an interactive visualization of a higher-dimensional mathematical model. It does not assert that people can physically access other times or move through a fourth spatial direction.

## Controls

| Environment | Input | Action |
|---|---|---|
| Black-hole approach | Drag | Orbit the observer |
| Black-hole approach | Scroll | Approach or retreat |
| Black-hole approach | Cross button / E | Enter the higher-dimensional environment when close to the horizon |
| 4D spatial environment | W slider | Change the hypersphere cross-section |
| Temporal environment | T slider | Scrub between past, present and future states |
| Temporal environment | Play/Pause | Animate or freeze the event-time coordinate |
| Spatial environment | W A S D | Fly through the environment |
| Spatial environment | V / Enter Volume | Glide into the visible hypersphere cross-section |
| Spatial environment | C / Center View | Return to the composed exterior camera |
| Spatial environment | Drag | Look around |
| Spatial environment | Scroll | Move along the view direction |
| Either | R / restart control | Restart the journey |
| Either | Fullscreen control | Enter or exit fullscreen |

## Run locally

Requirements: Node.js 22.12+ and npm.

\`\`\`powershell
git clone -b spacetime-experience https://github.com/Rajarshi-labs/NEURALVERSE.git
cd NEURALVERSE
npm.cmd install
npm.cmd run dev
\`\`\`

Open the localhost URL printed by Vite.

## Rendering and performance

The renderer uses WebGL 2, antialiasing and a **MAXIMUM 8K** internal render target (up to 7680×4320 / 33.18 megapixels) in both environments. The preset removes the previous arbitrary pixel budget and supersampling cap; the only limit is the active GPU/browser's maximum texture, renderbuffer and viewport dimensions. A Balanced option remains available. The 4D volume uses a 72-sample per-ray integration with domain-warped plasma filaments, temporal density animation, directional scattering and self-emission. A separately shaded atmospheric halo, high-detail tesseract edges, procedural light shafts, nebula, temporal afterimages, selective bloom and subtle chromatic/filmic finishing complete the 4D composition. The camera has a composed entrance move, an animated hypersphere interior dive and a recenter action. The T timeline scrubs deterministic geometric states and plays smoothly from past to future and back. This is an extremely heavy real-time setting and may exceed GPU memory or cause frame drops on some systems. Actual output resolution is displayed in the interface and may be lower than 8K when the graphics device reports smaller hardware limits. The project has passed GitHub TypeScript, unit-test and production-build checks. These checks do not compile every GLSL shader on a user's specific graphics driver, prove physical correctness of the visual approximation, or certify frame rate. Perform a real browser/GPU review before presenting this as a finished public release.

## Project structure

\`\`\`text
src/
  App.tsx
  spacetime/
    SpacetimeExperience.tsx   Scene lifecycle, camera, controls and temporal UI
    SchwarzschildShader.ts    Black-hole and accretion-disk shader
    TesseractWorld.ts         4D geometry, hypersphere and event-time field
    SpacetimeExperience.css   Immersive overlay and responsive controls
    TesseractWorld.test.ts    Tesseract topology, rotations and slice tests
\`\`\`

## Scope

NEURALVERSE is an original interactive visualization inspired by cinematic depictions of spacetime. It does not use or reproduce movie footage, proprietary film assets, or the exact scenes from any film.

## License

MIT. See [LICENSE](./LICENSE).
