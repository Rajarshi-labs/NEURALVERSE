<div align="center">

# NEURALVERSE

**An interactive real-time exploration of curved spacetime, four-dimensional geometry, and temporal evolution.**

[Live experience](https://rajarshi-labs.github.io/NEURALVERSE/) · [Source code](https://github.com/Rajarshi-labs/NEURALVERSE) · [Release history](https://github.com/Rajarshi-labs/NEURALVERSE/pull/1)

[![CI](https://github.com/Rajarshi-labs/NEURALVERSE/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Rajarshi-labs/NEURALVERSE/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

</div>

## Overview

NEURALVERSE is a browser-based WebGL experience built with React, TypeScript, Three.js, and custom GLSL shaders. It combines three connected elements:

1. **Black-hole approach** — a real-time, per-pixel Kerr ray tracer using Carter-separated null geodesics, spin-dependent horizons and ISCO, repeated disk crossings for higher-order images, and time-dependent magnetized-plasma emission.
2. **Four-dimensional spatial environment** — a tesseract-based scene with six independent 4D rotation planes, perspective projection, and an interactive W-coordinate hypersphere cross-section.
3. **Temporal evolution** — a separate T parameter that lets the viewer scrub, play, and pause deterministic geometric states.

The spatial model is represented as `(x, y, z, w; t)`: W is the fourth spatial coordinate; T is a separate event-time parameter.

## Highlights

- Tesseract topology: **16 vertices, 32 edges, and 8 cubic cells**.
- Rotations across **XY, XZ, XW, YZ, YW, and ZW** coordinate planes.
- Four-dimensional-to-three-dimensional perspective projection.
- Hypersphere cross-section radius for a unit hypersphere: `r(w) = sqrt(1 - w²)`.
- Custom GLSL ray integration for the black-hole environment.
- Kerr frame dragging, prograde circular disk orbits, gravitational/Doppler frequency shift, repeated photon subring paths, and an evolving 2D resistive-MHD disk-patch plasma with imposed periodic shear, coupled to thermal-synchrotron-inspired emission.
- Camera orbit, free-flight navigation, scene transitions, and fullscreen mode.
- Two rendering presets, including an internal cinematic target of up to **3840 × 2160**, subject to device limits.

## Technology

| Area | Tools |
|---|---|
| Application | React, TypeScript, Vite |
| 3D rendering | Three.js, WebGL 2 |
| Shaders | GLSL 3.0 |
| Testing | Vitest, TypeScript, glslangValidator |
| Deployment | GitHub Pages |

## Try it

Open the [live experience](https://rajarshi-labs.github.io/NEURALVERSE/) in a desktop browser with WebGL 2 enabled. A compatible GPU driver is recommended.

### Hardware requirements

The renderer is GPU-intensive: the black-hole scene traces a separate backward light ray for each output pixel, while the 4D environment also uses a volumetric shader. These are practical starting points, not guaranteed performance ratings; browser, driver, display resolution, GPU power limits, and the selected quality mode all affect results.

| Tier | GPU | System memory | CPU | Intended use |
|---|---|---:|---|---|
| **Minimum / Balanced** | WebGL 2-capable dedicated GPU with **4 GB VRAM** | **16 GB RAM** | Modern 4-core CPU | 1080p class display, BALANCED mode |
| **Recommended / High quality** | Dedicated GPU with **8 GB VRAM or more** | **32 GB RAM** | Modern 6- to 8-core CPU | 1440p to 4K displays, higher ray-step count |
| **Maximum / 4K target** | Dedicated GPU with **8 GB VRAM or more recommended** | **32 GB RAM** | Modern 8-core or better CPU | 4K internal rendering and long Kerr geodesic budgets; real-time 4K is not guaranteed |

**Required software support:** a current desktop browser (Chrome or Edge recommended), WebGL 2, current graphics drivers, and browser hardware acceleration enabled.

A laptop with **RTX 3050 4 GB VRAM and 16 GB RAM** should use BALANCED mode first. The cinematic Kerr mode can be demanding because it integrates curved photon paths and may retain rays near unstable photon orbits. The internal 4K target is a ceiling, not a guaranteed real-time frame rate; 4 GB VRAM may require reducing resolution or ray-step quality.

### Controls

| Environment | Input | Action |
|---|---|---|
| Black-hole approach | Drag | Orbit the observer |
| Black-hole approach | Scroll | Approach or retreat |
| Black-hole approach | E | Enter the 4D environment when close enough |
| 4D environment | W slider | Change the spatial cross-section |
| 4D environment | T slider | Scrub the temporal state |
| 4D environment | Play / Pause | Animate or hold T |
| 4D environment | WASD + mouse | Fly and look around |
| 4D environment | V | Enter or exit the visible volume |
| 4D environment | C | Center the exterior view |
| 4D environment | Backspace | Return to the black-hole scene |
| Either | Fullscreen control | Toggle fullscreen |

## Run locally

**Requirements:** Node.js 22.12 or later and npm.

```powershell
git clone https://github.com/Rajarshi-labs/NEURALVERSE.git
cd NEURALVERSE
npm.cmd install
npm.cmd run dev
```

Open the local URL printed by Vite.

### Quality checks

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run validate:shaders
npm.cmd run build
```

The shader validation command requires `glslangValidator` from the Khronos GLSL reference compiler. GitHub Actions installs it automatically and runs shader validation, type checking, unit tests, and a production build.

## Rendering and performance

The **MAXIMUM 4K · KERR** preset requests an internal render target up to **3840 × 2160**, subject to the active GPU's texture, renderbuffer, and viewport limits. The Kerr shader integrates the separated radial and polar Carter equations with up to **8,192 adaptive Mino-parameter steps per pixel** in cinematic mode and up to **4,096** in balanced mode. The solver follows repeated equatorial crossings, allowing direct and higher-order disk images to form from the ray paths. Rays that hit the disk, reach the horizon, or escape terminate early. Near-critical trajectories can consume most of the step budget and lower frame rate substantially.

The disk couples Kerr ray tracing to an evolving 2D incompressible resistive-MHD disk-patch simulation of vorticity and magnetic vector potential, with periodic boundaries and a smooth imposed shear profile. Its density, temperature, magnetic-field and current fields feed a semi-analytic thermal-synchrotron emission and optical-depth model. This is a reduced Newtonian local-disk plasma simulation, not a full 3D GRMHD evolution in Kerr spacetime. The separate 4D hypersphere volume shader uses **72 samples per ray**; that count does not describe the Kerr ray tracer. Use BALANCED mode on 4 GB GPUs. The 4K value is an internal render-target ceiling, not native monitor output or a guaranteed real-time frame rate.

## Scientific scope and limitations

NEURALVERSE is an interactive scientific-fiction visualization, not a validated astrophysics simulator.

- The black-hole scene integrates Kerr null geodesics with Carter constants and a spin-dependent prograde ISCO. Disk emissivity is coupled to a reduced 2D resistive-MHD disk-patch simulation with imposed periodic shear, then rendered with a semi-analytic thermal-synchrotron and optical-depth model. The plasma solver is Newtonian and local; it is not a full 3D GRMHD evolution in Kerr spacetime, a polarized radiative-transfer solver, or the proprietary DNGR renderer used for *Interstellar*.
- A 2D display cannot show four spatial dimensions directly. The fourth coordinate is represented through mathematical rotations, projections, and cross-sections.
- T is an authored event-state parameter, not a physical time-travel mechanism.
- Shader compilation and CI success do not prove identical output across browsers, GPUs, and graphics drivers.

See [Scientific scope](docs/SCIENTIFIC_SCOPE.md), [Graphics methods](docs/GRAPHICS.md), and [Verification status](docs/VERIFICATION.md) for the assumptions and release limits.

## Repository layout

```text
src/
  App.tsx
  main.tsx
  spacetime/
    SpacetimeExperience.tsx
    SpacetimeExperience.css
    KerrShader.ts
    kerrGeodesic.ts
    kerrGeodesic.test.ts
    plasmaSimulation.ts
    plasmaSimulation.test.ts
    SchwarzschildShader.ts (legacy reference)
    SchwarzschildShader.test.ts
    TesseractWorld.ts
    TesseractWorld.test.ts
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
```

## Branches

| Branch | Purpose |
|---|---|
| `main` | Current source code and default branch |
| `gh-pages` | Generated static website artifact |

The experimental `spacetime-experience` branch was merged into `main` through [PR #1](https://github.com/Rajarshi-labs/NEURALVERSE/pull/1).

## Publishing

The live site is served from the `gh-pages` branch. To publish the latest `main` source from Windows PowerShell:

```powershell
git switch main
git pull origin main
npm.cmd install
npm.cmd run build -- --base=/NEURALVERSE/
New-Item -Path .\dist\.nojekyll -ItemType File -Force
npx.cmd --yes gh-pages -d dist -b gh-pages --dotfiles
```

GitHub Pages then publishes the generated files. Keep source code on `main`; do not commit the `dist` directory to the source branch.

## License

Released under the [MIT License](LICENSE).
