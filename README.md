<div align="center">

# NEURALVERSE

**An open-source WebGL 2 experience exploring Kerr black-hole lensing, four-dimensional geometry, and temporal evolution.**

[Live experience](https://rajarshi-labs.github.io/NEURALVERSE/) · [Source](https://github.com/Rajarshi-labs/NEURALVERSE) · [Commit history](https://github.com/Rajarshi-labs/NEURALVERSE/commits/main)

[![CI](https://github.com/Rajarshi-labs/NEURALVERSE/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Rajarshi-labs/NEURALVERSE/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

</div>

## Overview

NEURALVERSE is a browser-based interactive experience built with React, TypeScript, Three.js, WebGL 2, and GLSL. It brings together a rotating-black-hole visualization and an explorable four-dimensional geometric environment.

The project is experimental. Its graphics use numerical and physical ideas, but it is not a validated astrophysics simulator.

## Features

### Kerr black-hole environment

- Per-pixel backward ray tracing through Kerr spacetime.
- Spin-dependent event horizon and prograde innermost stable circular orbit (ISCO).
- Frame dragging and gravitational/Doppler frequency shifts.
- Repeated equatorial disk crossings that produce a finite set of higher-order lensed disk images.
- Time-dependent disk structure supplied by a reduced 2D resistive-MHD patch model.
- Interactive camera orbit, approach/retreat, and quality controls.

### Four-dimensional environment

- Tesseract topology: 16 vertices, 32 edges, and 8 cubic cells.
- Rotations in all six coordinate planes: XY, XZ, XW, YZ, YW, and ZW.
- Four-dimensional perspective projection into the 3D scene.
- Interactive W-coordinate hypersphere cross-section.
- A separate T parameter for scrubbing, playing, and pausing geometric states.
- Free-flight navigation and fullscreen mode.

## Live experience

Open the [live site](https://rajarshi-labs.github.io/NEURALVERSE/) in a desktop browser with WebGL 2 enabled. Chrome or Edge with hardware acceleration enabled is recommended.

The published site is served from the `gh-pages` branch. The application source and documentation live on `main`.

## Technology

| Area | Stack |
|---|---|
| Application | React, TypeScript, Vite |
| 3D rendering | Three.js, WebGL 2 |
| GPU shaders | GLSL 3.0 |
| Tests | Vitest, TypeScript |
| Shader validation | `glslangValidator` |
| Hosting | GitHub Pages |

## Requirements

For local development:

- Node.js **22.12 or later**
- npm
- Git

For the live experience:

- A current desktop browser with WebGL 2 support
- Current GPU drivers
- Browser hardware acceleration enabled

### Graphics performance

The black-hole renderer traces a backward light ray per output pixel. Near-critical trajectories can use much of the integration budget, so the maximum preset can be expensive.

| Preset | Internal target | Ray-step budget |
|---|---:|---:|
| **BALANCED KERR** | Up to 1920 × 1080 | Up to 4,096 steps per ray |
| **MAXIMUM 4K · KERR** | Up to 3840 × 2160 | Up to 8,192 steps per ray |

These are upper targets, not guaranteed drawing-buffer sizes or frame rates. The actual render target is limited by the browser and GPU. A dedicated GPU with 8 GB VRAM or more is recommended for maximum quality. Start with BALANCED KERR on 4 GB GPUs.

## Controls

| Environment | Input | Action |
|---|---|---|
| Black-hole approach | Drag | Orbit the observer |
| Black-hole approach | Scroll | Approach or retreat |
| Black-hole approach | E | Enter the 4D environment when close enough |
| 4D environment | W slider | Change the spatial cross-section |
| 4D environment | T slider | Scrub the geometric state |
| 4D environment | Play / Pause | Animate or hold T |
| 4D environment | WASD + mouse | Fly and look around |
| 4D environment | V | Enter or exit the visible volume |
| 4D environment | C | Center the exterior view |
| 4D environment | Backspace | Return to the black-hole scene |
| Either | Fullscreen control | Toggle fullscreen |

## Run locally

Clone the repository and start the Vite development server:

```bash
git clone https://github.com/Rajarshi-labs/NEURALVERSE.git
cd NEURALVERSE
npm ci
npm run dev
```

Open the local URL printed by Vite.

On Windows PowerShell, use the `.cmd` shim if your execution policy blocks the npm PowerShell script:

```powershell
npm.cmd ci
npm.cmd run dev
```

### Run the quality checks

```bash
npm run typecheck
npm test
npm run validate:shaders
npm run build
```

The committed `package-lock.json` pins the dependency graph. Use `npm ci` for a clean, reproducible install. The shader-validation script requires `glslangValidator`; the GitHub Actions workflow installs it automatically.

## Repository structure

```text
src/
  App.tsx
  main.tsx
  spacetime/
    SpacetimeExperience.tsx
    KerrShader.ts
    kerrGeodesic.ts
    plasmaSimulation.ts
    TesseractWorld.ts
    renderResolution.ts
    cameraSmoothing.ts
    * test files
  styles/
    global.css
docs/
  ARCHITECTURE.md
  GRAPHICS.md
  ROADMAP.md
  SCIENTIFIC_SCOPE.md
  VERIFICATION.md
scripts/
  validate-shaders.mjs
.github/
  workflows/ci.yml
```

## Scientific scope and limitations

The Kerr renderer follows a finite numerical integration budget and a finite number of equatorial disk crossings. It can show direct and higher-order lensed disk images, but it does not calculate an infinite hierarchy of photon subrings.

The disk texture is driven by a reduced **2D, Newtonian, incompressible resistive-MHD local-patch model**. It is not a global 3D GRMHD simulation evolved self-consistently in Kerr spacetime. The emission and optical-depth calculations are approximations; this is not a full polarized general-relativistic radiative-transfer pipeline.

The four-dimensional environment represents a 4D object through rotations, projections, and cross-sections. A 2D display does not directly show a fourth spatial direction.

NEURALVERSE is not the proprietary DNGR renderer used for *Interstellar*. See [Scientific scope](docs/SCIENTIFIC_SCOPE.md), [Graphics methods](docs/GRAPHICS.md), and [Architecture](docs/ARCHITECTURE.md) for details.

## Development workflow

- `main` is the source-of-truth branch.
- `gh-pages` contains generated static files used by GitHub Pages.
- Create short-lived feature branches from `main`, open a pull request, and remove the feature branch after it is merged.
- Do not commit generated `dist/` output to `main`.

See [Contributing](CONTRIBUTING.md) before opening a pull request. Report security issues using the process in [SECURITY.md](SECURITY.md).

## Publishing

The GitHub Actions workflow in `.github/workflows/deploy-pages.yml` automatically builds the site and publishes `dist/` to `gh-pages` whenever a change is pushed to `main`. The workflow uses the repository's `GITHUB_TOKEN`; no personal access token or local deployment dependency is required.

You can also start a deployment manually from **Actions → Deploy GitHub Pages → Run workflow**.

For a local build preview:

```powershell
git switch main
git pull --ff-only origin main
npm.cmd install
npm.cmd run build -- --base=/NEURALVERSE/
npm.cmd run preview
```

The generated `dist/` directory is a deployment artifact. Do not commit it to `main`; the deployment workflow publishes it to `gh-pages`.

## License

NEURALVERSE is released under the [MIT License](LICENSE).
