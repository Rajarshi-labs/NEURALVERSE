# NEURALVERSE

**An immersive, real-time journey through curved spacetime and four-dimensional geometry.**

NEURALVERSE is an original browser-based WebGL experience. It is designed as a continuous visual journey rather than an AI dashboard or a training demo.

## Environments

### 1. The black-hole approach

A custom GLSL fragment shader renders a Schwarzschild-inspired black hole scene:

- Gravitational light bending using a real-time numerical ray integration.
- A dark capture shadow and a narrow photon-ring approximation.
- A procedural accretion disk with turbulent structure, temperature variation and directional brightness.
- A generated deep-space starfield and subtle nebular dust.
- A slow introductory camera move, followed by orbit and approach controls.

The renderer is an original scientific-fiction visualization. It is not a reproduction of *Interstellar*, its proprietary DNGR pipeline, or its exact shots. The black-hole field is a visual approximation, not a validated general-relativity solver or a full Kerr black-hole simulation.

### 2. The four-dimensional corridor

The second environment is a mathematical tesseract exploration:

- 16 four-dimensional vertices and 32 hypercube edges.
- Rotations in the XY, YZ, XZ, XW, YW and ZW planes.
- Perspective projection from four dimensions into the three-dimensional scene.
- A corridor of W-coordinate cross-sections.
- Translucent cell faces and links between corresponding vertices.
- A W-coordinate slider to emphasize different cross-sections.

A screen cannot display a fourth spatial dimension directly. NEURALVERSE represents it through mathematically defined rotations and three-dimensional projections.

## Controls

| Environment | Input | Action |
|---|---|---|
| Black-hole approach | Drag | Orbit the observer |
| Black-hole approach | Scroll | Approach or retreat |
| Black-hole approach | Cross button / E | Enter the four-dimensional environment when close to the horizon |
| Tesseract corridor | W A S D | Fly through the environment |
| Tesseract corridor | Drag | Look around |
| Tesseract corridor | Scroll | Move along the view direction |
| Tesseract corridor | W-coordinate slider | Change the emphasized cross-section |
| Tesseract corridor | Backspace | Return to the black-hole environment |
| Either | R | Restart the journey |
| Either | Fullscreen control | Enter or exit fullscreen |

## Run locally

Requirements: Node.js 22.12+ and npm.

```powershell
git clone -b spacetime-experience https://github.com/Rajarshi-labs/NEURALVERSE.git
cd NEURALVERSE
npm.cmd install
npm.cmd run dev
```

Open the localhost URL printed by Vite.

## Rendering and performance

The renderer uses WebGL 2, native CSS-pixel resolution up to a 1920-pixel width cap, and a restrained bloom pass. Actual frame rate depends on the browser, graphics driver, display resolution and GPU. The project has not been benchmarked across hardware.

## Project structure

```text
src/
  App.tsx
  spacetime/
    SpacetimeExperience.tsx   Scene lifecycle, camera, controls and transitions
    SchwarzschildShader.ts    Black-hole and accretion-disk shader
    TesseractWorld.ts         Four-dimensional geometry and corridor
    SpacetimeExperience.css   Immersive overlay and responsive controls
    TesseractWorld.test.ts    Tesseract topology and rotation tests
```

## Scope

NEURALVERSE is an original interactive visualization inspired by cinematic depictions of spacetime. It does not use or reproduce movie footage, proprietary film assets, or the exact scenes from any film.

## License

MIT. See [LICENSE](./LICENSE).
