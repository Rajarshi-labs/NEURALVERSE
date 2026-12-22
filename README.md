<div align="center">

# NEURALVERSE

**A real-time WebGL experience exploring Kerr black-hole lensing, four-dimensional geometry, and temporal evolution.**

[Open the live experience](https://rajarshi-labs.github.io/NEURALVERSE/) · [View source](https://github.com/Rajarshi-labs/NEURALVERSE) · [Read the scientific scope](docs/SCIENTIFIC_SCOPE.md)

[![CI](https://github.com/Rajarshi-labs/NEURALVERSE/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Rajarshi-labs/NEURALVERSE/actions/workflows/ci.yml)
[![GitHub Pages](https://github.com/Rajarshi-labs/NEURALVERSE/actions/workflows/deploy-pages.yml/badge.svg?branch=main)](https://github.com/Rajarshi-labs/NEURALVERSE/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

</div>

## What is NEURALVERSE?

NEURALVERSE is an experimental, browser-based graphics project built with React, TypeScript, Three.js, WebGL 2, and GLSL. It connects two interactive scenes:

1. **Kerr black-hole approach:** a full-screen ray-traced view of a rotating black hole and its accretion disk.
2. **Four-dimensional environment:** an explorable tesseract and hypersphere visualization, with independent spatial and temporal controls.

The project uses numerical methods inspired by general relativity and magnetohydrodynamics, but it is **not a validated astrophysics simulator**. The approximations and limits are documented below and in the technical notes.

## Explore the two environments

### Kerr black-hole lensing

- One backward light ray is traced per output pixel through a Kerr spacetime using a finite integration budget.
- Photon constants are derived from a local zero-angular-momentum-observer (ZAMO) frame; the ray follows the separated Carter equations in Boyer–Lindquist coordinates.
- Black-hole spin changes the calculated outer horizon and prograde innermost stable circular orbit (ISCO).
- Repeated equatorial-disk crossings produce a finite set of direct and higher-order lensed disk images.
- The disk appearance is driven in part by a reduced, time-evolving 64 × 64, two-dimensional resistive-MHD patch model.
- Controls expose spin, viewing inclination, observer distance, disk radiance, higher-order image gain, and camera presets.

### Four-dimensional geometry

- A tesseract is represented by its **16 vertices, 32 edges, 24 square faces, and 8 cubic cells**.
- The geometry can rotate independently in all six coordinate planes: XY, XZ, XW, YZ, YW, and ZW.
- Four-dimensional coordinates are perspective-projected into the three-dimensional WebGL scene.
- A W-coordinate slider selects a spatial cross-section; a separate T control scrubs or animates the temporal state.
- A shader-rendered hypersphere, projected W-slice cube, coordinate axes, procedural nebula, and light shafts provide additional visual layers.
- Free-flight navigation, geometry visibility controls, rotation presets, and browser-local save/restore are available.

## Open the live experience

The published application is hosted on GitHub Pages:

**[Launch NEURALVERSE](https://rajarshi-labs.github.io/NEURALVERSE/)**

Use a current desktop browser with WebGL 2 support and hardware acceleration enabled. Chrome or Edge are recommended. The application source is on `main`; the generated website is published to `gh-pages`.

## Controls

Controls change with the active scene.

| Scene | Input | Action |
|---|---|---|
| Kerr approach | Drag on the scene | Orbit the observer |
| Kerr approach | Scroll | Approach or retreat |
| Kerr approach | Kerr parameter sliders | Adjust spin, inclination, distance, disk radiance, and higher-order image gain |
| Kerr approach | FACE-ON / CINEMATIC / EDGE-ON | Apply a camera preset |
| Kerr approach | Click **ENTER THE 4D FIELD** or press **E** | Enter the 4D scene when the observer is closer than 7.5 M |
| 4D environment | W-coordinate slider | Change the spatial cross-section |
| 4D environment | T timeline | Scrub the temporal state |
| 4D environment | PLAY TIME / PAUSE TIME | Start or hold temporal evolution |
| 4D environment | Six rotation sliders | Adjust XY, XZ, XW, YZ, YW, and ZW rotations |
| 4D environment | Geometry switches | Show or hide vertices, edges, faces, W-slice cube, and axes |
| 4D environment | WASD + drag | Move and look around |
| 4D environment | Scroll | Fly forward or backward |
| 4D environment | V | Enter or exit the visible hypersphere volume |
| 4D environment | C | Center the exterior view |
| 4D environment | Backspace | Return to the black-hole scene |
| Either scene | R | Restart the experience |
| Either scene | Top-right quality control | Switch between maximum and balanced rendering |
| Either scene | Fullscreen control | Toggle fullscreen |
| Either scene | Scientific notes control | Open the current scene's model notes and limitations |

**Important:** E is enabled only when the observer is within the scene's approach threshold. This is a transition into the 4D visualization, not a simulated event-horizon crossing. W and T are on-screen sliders, not keyboard shortcuts.

Visualization presets can be saved and restored in the current browser using local storage. They are not uploaded or synchronized between devices.

## Rendering quality and performance

The Kerr scene offers two internal render targets:

| Preset | Maximum internal target | Ray integration budget |
|---|---:|---:|
| **MAXIMUM 4K · KERR** | Up to 3840 × 2160 | Up to 8,192 Mino-parameter steps per ray |
| **BALANCED KERR** | Up to 1920 × 1080 | Up to 4,096 Mino-parameter steps per ray |

The renderer also caps dimensions to the limits reported by the active WebGL device. These figures are internal targets, **not guaranteed drawing-buffer dimensions, display resolution, or frame rates**. Near-critical rays can consume much of the integration budget. Maximum quality can use substantially more GPU memory and processing time; start with balanced quality on lower-memory GPUs.

No FPS, VRAM, thermal, or cross-device performance guarantee is made. See [Graphics and numerical methods](docs/GRAPHICS.md) for implementation details.

## Technology

| Area | Technology |
|---|---|
| UI and application | React, TypeScript, Vite |
| 3D environment | Three.js |
| Black-hole renderer | WebGL 2, GLSL 3.0 |
| 4D procedural shaders | GLSL |
| Tests | Vitest |
| Shader syntax/link validation | `glslangValidator` |
| Hosting | GitHub Pages |

## Run locally

### Requirements

- Node.js **22.12 or later**
- npm
- Git
- `glslangValidator` for local shader validation
- A WebGL 2-capable browser for running the experience

### Install and start the development server

```bash
git clone https://github.com/Rajarshi-labs/NEURALVERSE.git
cd NEURALVERSE
npm ci
npm run dev
```

Open the local URL printed by Vite.

On Windows PowerShell, use `npm.cmd` if the npm PowerShell shim is blocked by the execution policy:

```powershell
npm.cmd ci
npm.cmd run dev
```

### Run the project checks

Run these before proposing or publishing a code change:

```bash
npm ci
npm audit --audit-level=high
npm run validate:shaders
npm run typecheck
npm test
npm run build
```

On Windows PowerShell, use `npm.cmd` in place of `npm` if needed. The shader check requires `glslangValidator`; GitHub Actions installs it on the CI runner. The dependency audit gate fails on high- or critical-severity advisories; it is not a claim that lower-severity advisories do not exist.

The committed `package-lock.json` pins the dependency graph. Use `npm ci` for clean, reproducible installs rather than `npm install`.

## Repository layout

```text
.
├── .github/
│   └── workflows/
│       ├── ci.yml
│       ├── deploy-pages.yml
│       └── cleanup-merged-branches.yml
├── docs/
│   ├── ARCHITECTURE.md
│   ├── AUDIT.md
│   ├── GRAPHICS.md
│   ├── ROADMAP.md
│   ├── SCIENTIFIC_SCOPE.md
│   └── VERIFICATION.md
├── public/
│   └── favicon.svg
├── scripts/
│   └── validate-shaders.mjs
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── vite-env.d.ts
│   ├── spacetime/
│   │   ├── SpacetimeExperience.tsx
│   │   ├── SpacetimeExperience.css
│   │   ├── KerrShader.ts
│   │   ├── kerrGeodesic.ts
│   │   ├── plasmaSimulation.ts
│   │   ├── TesseractWorld.ts
│   │   ├── renderResolution.ts
│   │   ├── cameraSmoothing.ts
│   │   ├── SchwarzschildShader.ts       # retained reference implementation
│   │   └── *.test.ts
│   └── styles/
│       └── global.css
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

## Scientific scope and limitations

The visuals are deliberately bounded approximations:

- The Kerr ray tracer uses finite Mino-step and disk-crossing budgets. It can produce direct and higher-order lensed disk images, but it does not calculate an infinite hierarchy of photon subrings.
- The accretion flow is a **64 × 64, Newtonian, incompressible, resistive-MHD local patch** with periodic boundaries. It is not a global 3D GRMHD simulation and is not evolved self-consistently in the Kerr metric.
- Disk emission uses approximate emissivity, optical-depth, and relativistic frequency-shift treatments. This is not a full polarized general-relativistic radiative-transfer pipeline; it omits effects such as Faraday rotation/conversion and radiation feedback.
- The four-dimensional environment visualizes projections, rotations, and fixed-W cross-sections. A conventional 3D display does not show a fourth spatial direction directly.
- NEURALVERSE is not the proprietary DNGR renderer used for *Interstellar*.

Read [Scientific scope](docs/SCIENTIFIC_SCOPE.md), [Architecture](docs/ARCHITECTURE.md), and [Graphics methods](docs/GRAPHICS.md) for the detailed model and assumptions.

## Development and publishing

- `main` is the source-of-truth branch.
- `gh-pages` contains the generated static site used by GitHub Pages. Do not edit or delete it as a source branch.
- Create short-lived feature branches from `main`, open a pull request, and remove the feature branch after it is merged.
- Do not commit generated `dist/` output, local environment files, or build artifacts to `main`.

The CI workflow runs on pushes and pull requests targeting `main`. A push or merge to `main` triggers the **Deploy GitHub Pages** workflow, which installs the locked dependencies, builds with the `/NEURALVERSE/` base path, and publishes `dist/` to `gh-pages`. The deployment uses the repository's `GITHUB_TOKEN`; no personal access token or local deployment dependency is required. A manual deployment can also be started from **Actions → Deploy GitHub Pages → Run workflow**.

To build and preview the site locally using the GitHub Pages base path:

```powershell
npm.cmd ci
npm.cmd run build -- --base=/NEURALVERSE/
npm.cmd run preview
```

See [Contributing](CONTRIBUTING.md) before opening a pull request. Report security issues using the process in [SECURITY](SECURITY.md).

## License

NEURALVERSE is distributed under the [MIT License](LICENSE).
