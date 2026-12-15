# NEURALVERSE

**An interactive journey through spacetime and computation.**

NEURALVERSE is a real-time WebGL experience. The current **spacetime-experience** branch changes the former diagram-first Real Intelligence scene into two connected environments: a black-hole approach field and an explorable four-dimensional hypercube corridor.

This is a live renderer, not a pre-rendered film. The GPU runs a custom fragment shader for the black-hole view, while Three.js renders the 4D geometry after mathematical rotation and projection.

## Current experience

### Gargantua — Schwarzschild-inspired lensing

- A full-screen GLSL 3.0 fragment shader traces light rays through an approximate static, spherically symmetric gravitational field.
- The ray path is integrated in the shader with an RK4-style update.
- The field renders a dark capture region, an approximate photon-sphere glow, a procedural accretion disk, Doppler-like brightness variation and a procedurally generated starfield.
- A short automatic approach sequence introduces the black hole; drag or scroll at any time to take control.
- Double-click to reset the observer view. At close range, use the on-screen control or press **E** to enter the next environment.

**Scientific scope:** this is a Schwarzschild-inspired real-time visual approximation. It is not the Interstellar DNGR renderer, does not solve the full Kerr metric for a spinning black hole, and is not a validated astrophysics simulator.

### Tesseract — a 4D geometry corridor

- The central hypercube has **16 four-dimensional vertices and 32 edges**.
- Its vertices undergo rotations in the XY, YZ, XZ, XW, YW and ZW planes.
- A perspective projection maps the rotated 4D coordinates into the 3D scene.
- Nineteen W-coordinate slices are arranged as a corridor, with translucent cell faces and fibres joining corresponding vertices between neighbouring slices.
- Move the W-coordinate slider to emphasise a different cross-section.
- Use **W A S D**, mouse-look and the scroll wheel to navigate the corridor. Press **Backspace** to return to the black-hole field. Scene changes use a brief fade to black.

The tesseract is a mathematically defined four-dimensional object represented through three-dimensional projections and cross-sections. A conventional display cannot show a fourth spatial dimension directly.

## The live learning connection

The existing 2–32–32–32–1 XOR multilayer perceptron still trains in a dedicated Web Worker using full-batch backpropagation and Adam. Actual activation, gradient and loss measurements modulate selected visual parameters in both environments.

This small model is an interactive learning signal source; it is not a general-purpose AI model and it does not calculate the black-hole geometry.

## Requirements

- Node.js **22.12+** and npm.
- A browser with a working WebGL 2 context and current GPU drivers.
- The black-hole fragment shader is computationally heavier than the former network diagram. It skips numerical integration for rays outside the strong-lensing region and caps internal render resolution; frame rate still depends on the browser, GPU, driver and screen size.

## Run this branch locally

From your existing repository folder in PowerShell:

```powershell
git fetch origin
git checkout spacetime-experience
npm.cmd install
npm.cmd run dev
```

Open the localhost URL printed by Vite.

To return to the current main branch:

```powershell
git checkout main
```

## Controls

| Environment | Control | Action |
|---|---|---|
| Black hole | Drag | Change observer direction |
| Black hole | Scroll | Approach / retreat (interrupts the intro) |
| Black hole | Double-click | Reset observer view |
| Black hole | Double-click | Reset observer view |
| Black hole | E | Enter the tesseract |
| Tesseract | W A S D + mouse drag | Fly and look |
| Tesseract | Scroll | Move along the view direction |
| Tesseract | W-slice slider | Change the emphasised 4D cross-section |
| Tesseract | Backspace | Return to black hole |

The training controls remain in the lower HUD: train, pause and reset. Pause is acknowledged by the worker; after that acknowledgement, no old scheduled callback can advance another epoch.

## Architecture

```text
src/
  App.tsx
  mode-a/ModeA.tsx                 Spacetime experience entry point
  spacetime/
    SpacetimeExperience.tsx       Scene lifecycle, controls and learning bridge
    SchwarzschildShader.ts        GLSL 3.0 ray integration and black-hole shading
    TesseractWorld.ts             4D hypercube, projection and time-slice corridor
    SpacetimeExperience.css       Minimal immersive HUD
    TesseractWorld.test.ts        4D topology and rotation tests
  engine/
    mlp.ts                        Actual XOR model and Adam optimizer
    training.worker.ts            Isolated training, pause and reset protocol
```

## Verification and limitations

The draft pull request runs the repository's TypeScript checks, unit tests and production build. Those checks do not compile the GLSL on a physical GPU or prove how cinematic the scene looks in a browser. No frame-time, VRAM, thermal or GPU compatibility matrix has been measured yet.

The current model is still the 99-neuron XOR network. The new 4D world is a mathematical visualization, not a physical time machine or a true haptic 4D device. The black-hole renderer is an approximation, not a reproduction of the film's proprietary visual-effects pipeline.

## Review branch

The spacetime work is kept on the separate `spacetime-experience` branch and in draft pull request [#1](https://github.com/Rajarshi-labs/NEURALVERSE/pull/1). It has not been merged into `main`.

## License

MIT. See [LICENSE](./LICENSE).
