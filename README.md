# NEURALVERSE

**An interactive journey through curved spacetime, a fourth spatial coordinate, and time.**

NEURALVERSE is an original browser-based WebGL experience built with React, TypeScript, and Three.js. It brings together two connected—but mathematically distinct—ideas:

- **Spatial W:** a fourth spatial coordinate beyond X, Y, and Z.
- **Temporal T:** an independent parameter that selects and animates the state of the spatial geometry.

The result is a visualization of a four-spatial-dimensional object evolving through time: `(x, y, z, w; t)`.

## Experience

### 1. The black-hole approach

A custom GLSL renderer creates a Schwarzschild-inspired black-hole scene with:

- Real-time numerical ray integration for gravitational light bending.
- A dark capture shadow and a narrow photon-ring approximation.
- A procedurally generated accretion disk with turbulent streams, radial temperature variation, and directional brightness.
- A generated star field and subtle deep-space haze.
- A slow introductory camera move, mouse orbit, and scroll-to-approach controls.

**Scientific scope:** this is a Schwarzschild-inspired visual approximation, not a validated general-relativity solver, a full Kerr rotating-black-hole simulation, or the proprietary DNGR rendering system used for *Interstellar*. The scene is original and does not contain film footage or copied film assets.

### 2. Explore the fourth spatial dimension

The spatial environment is built around the geometry of a tesseract and a hypersphere:

- A tesseract with **16 vertices, 32 edges, and 8 cubic cells**.
- Independent rotations in all six coordinate planes: XY, XZ, XW, YZ, YW, and ZW.
- A perspective projection from four spatial coordinates into the 3D scene.
- A visible 3D hypersphere cross-section controlled by W.
- A procedural volumetric plasma field, atmospheric halo, dimensional aperture, temporal echoes, light shafts, nebula, and spatial dust.
- A camera move that enters the scene, plus an optional camera dive into the visible hypersphere volume.

For a unit 4D hypersphere, a fixed-W slice has the 3D radius:

`r(w) = sqrt(1 - w*w)`

The scene scales this normalized radius for composition. At either endpoint, the 3D cross-section contracts to a point.

A screen cannot display four spatial dimensions directly. NEURALVERSE visualizes them through defined rotations, projections, and cross-sections; it is not a literal view from a human eye that can perceive a fourth spatial direction.

### 3. Time is a separate coordinate

T does not replace W. It selects the event state of the same spatial object:

- A worldline and moving cursor show the selected position on the temporal track.
- The T slider scrubs between past, present, and future states.
- Play/Pause animates or holds the selected state.
- The main tesseract orientation and temporal echoes are deterministic functions of T. Pausing T holds the main geometric pose while slower ambient plasma and background effects continue.
- Playback moves smoothly from past to future and back.

This is an authored temporal visualization—not a physical time-travel mechanism or a claim that other moments can be accessed as places.

## Controls

| Environment | Input | Action |
|---|---|---|
| Black-hole approach | Drag | Orbit the observer |
| Black-hole approach | Scroll | Approach or retreat |
| Black-hole approach | Cross Horizon button / E | Enter the 4D environment when close enough |
| 4D environment | W slider | Change the spatial hypersphere cross-section |
| 4D environment | T slider | Scrub the selected event state |
| 4D environment | Play / Pause | Animate or hold T |
| 4D environment | W A S D | Fly through the scene |
| 4D environment | Drag | Look around |
| 4D environment | Scroll | Move along the view direction |
| 4D environment | Enter Volume button / V | Glide into the current 3D hypersphere cross-section |
| 4D environment | Exit Volume / V | Return to the exterior view |
| 4D environment | Center View / C | Recenter the exterior camera |
| Either | Backspace | Return to the black-hole scene (from 4D) |
| Either | R / restart control | Restart the journey |
| Either | Fullscreen control | Enter or exit fullscreen |
| 4D environment | MAXIMUM 8K / BALANCED | Change the internal render target |

## Run locally

Requirements: **Node.js 22.12+** and npm.

PowerShell:

```powershell
git clone -b spacetime-experience https://github.com/Rajarshi-labs/NEURALVERSE.git
cd NEURALVERSE
npm.cmd install
npm.cmd run dev
```

Open the localhost URL printed by Vite.

To run the checks locally:

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

The extra shader validation command, `npm.cmd run validate:shaders`, requires `glslangValidator` from the Khronos GLSL reference compiler. GitHub Actions installs `glslang-tools` and runs this check automatically.

## Rendering

The **MAXIMUM 8K** preset requests an internal render target up to **7680 × 4320** (33.18 megapixels) in both environments. The actual target is limited by the WebGL device's reported texture, renderbuffer, and viewport limits. The live dimensions are shown in the interface.

The 4D volume shader integrates 72 samples per visible ray, with domain-warped cloud density, sparse filaments, directional scattering, and self-emission. The scene also uses an atmospheric halo, procedural light shafts, nebula, temporal echoes, selective bloom, and subtle cinematic grading.

This is an intentionally demanding real-time setting. A high internal render target is not the same as native 8K display output: the final image is limited by the monitor's physical resolution. Large render targets can exhaust browser/GPU memory or reduce frame rate; use **BALANCED** if the browser becomes unstable.

## Validation and release status

GitHub Actions checks:

1. GLSL shader-pair compilation with `glslangValidator`.
2. TypeScript typecheck.
3. Unit tests for tesseract topology, 4D rotations, projection, and hypersphere slices.
4. Production Vite build.

These checks validate source, geometry math, shader syntax under the validator, and the production bundle. They do **not** certify the visual output or performance on every browser/GPU driver, nor do they prove the artistic approximations are physically exact. A final real-browser review is required before describing the experience as production-ready.

## Project structure

```text
src/
  App.tsx
  spacetime/
    SpacetimeExperience.tsx   Scene lifecycle, camera, controls and temporal UI
    SchwarzschildShader.ts    Black-hole and accretion-disk shader
    TesseractWorld.ts         4D geometry, hypersphere and event-time field
    SpacetimeExperience.css   Immersive overlay and responsive controls
    TesseractWorld.test.ts    Tesseract topology, rotations and slice tests
docs/
  SCIENTIFIC_SCOPE.md         Coordinate model and scientific limitations
scripts/
  validate-shaders.mjs       GLSL compile-validation runner
```

## Scientific scope

See [docs/SCIENTIFIC_SCOPE.md](docs/SCIENTIFIC_SCOPE.md) for the coordinate model, mathematical assumptions, projection method, black-hole limitations, and recommended presentation settings.

## Publishing with a branch

This project can be published through a dedicated `gh-pages` branch. The source code remains on `spacetime-experience`; only the compiled static website is pushed to `gh-pages`.

From the repository root in Windows PowerShell:

```powershell
git switch spacetime-experience
git pull origin spacetime-experience
npm.cmd install
npm.cmd run build -- --base=/NEURALVERSE/
New-Item -Path .\dist\.nojekyll -ItemType File -Force
npx.cmd --yes gh-pages -d dist -b gh-pages --dotfiles
```

Then open **Settings → Pages** and set:

- **Source:** Deploy from a branch
- **Branch:** `gh-pages`
- **Folder:** `/(root)`

Click **Save**. The project site will be served at `https://rajarshi-labs.github.io/NEURALVERSE/`.

Build with the `/NEURALVERSE/` base path: this is a repository project site, not a user site at the domain root. Rebuild and republish whenever the source branch changes. The `gh-pages` package copies the contents of `dist` to the publishing branch; it does not copy your source code.

This removes the repository's custom artifact-deployment workflow. GitHub Pages still performs its own deployment workflow behind the scenes for branch publishing; that is normal platform behavior.

## License

MIT. See [LICENSE](LICENSE).
