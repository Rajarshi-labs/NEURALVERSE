# Verification status

## Automated verification

The main CI workflow runs the following checks for pushes and pull requests targeting `main`:

1. Install the exact dependency graph from `package-lock.json` with `npm ci`.
2. Run `npm audit --audit-level=high` against the locked dependency graph.
3. Validate extracted named and inline GLSL shader pairs with `glslangValidator`.
4. Run TypeScript type checking.
5. Run the Vitest unit-test suite.
6. Create a production Vite build.

The last verified runtime-code baseline recorded here is `b980f528188d96dc8414b041d1dc20c3874c048b` (2026-12-22). Its main-branch checks and Pages deployment completed successfully:

- [CI run 50987771719](https://github.com/Rajarshi-labs/NEURALVERSE/actions/runs/50987771719)
- [GitHub Pages deployment run 50987771912](https://github.com/Rajarshi-labs/NEURALVERSE/actions/runs/50987771912)

These run records refer to that source revision; they are not a substitute for the pull-request checks on later changes.

## Implemented numerical model

The active black-hole shader traces Kerr null geodesics in Boyer–Lindquist coordinates using Carter constants derived from a local ZAMO frame. The outer horizon and prograde ISCO depend on the spin parameter. The default spin is `a* = 0.94`. Repeated equatorial crossings allow a finite set of higher-order disk images to form.

The disk emission samples a reduced 64 × 64 periodic 2D resistive-MHD disk-patch simulation. The local solver evolves vorticity and magnetic vector potential, derives in-plane velocity and magnetic fields, and transports density and temperature. Its state feeds an approximate thermal-synchrotron-inspired emission and optical-depth model.

## Scientific limitations

- The MHD patch is Newtonian and two-dimensional. It is **not** a global 3D GRMHD simulation and is not evolved in the Kerr metric.
- The emission model is not a full polarized radiative-transfer solver and does not include self-consistent electron thermodynamics, Faraday rotation/conversion, or radiation feedback.
- Ray integration and disk-crossing budgets are finite. An infinite hierarchy of photon subrings is not claimed.
- The implementation is not the proprietary DNGR renderer used for *Interstellar*.

## What CI does not prove

- GLSL syntax validation does not guarantee identical runtime behaviour on every WebGL driver.
- TypeScript and unit tests do not prove visual quality, physical accuracy of every output pixel, or frame rate.
- CI does not measure GPU memory, FPS, thermal stability, or browser visual quality on a target laptop.
- Runtime compilation, screenshot review, context-loss recovery, and performance testing still require browser/device testing. The app pauses its animation loop on `webglcontextlost` and resumes on `webglcontextrestored`, but that recovery path has not yet been exercised on a real browser/GPU.
- The current automated workflow runs unit tests and a production build; it does not run end-to-end browser interaction tests.

## Rendering presets

- **MAXIMUM 4K · KERR:** internal target up to 3840 × 2160, with up to 8,192 Mino-parameter integration steps per ray.
- **BALANCED KERR:** internal target up to 1920 × 1080, with up to 4,096 steps per ray.

Actual drawing-buffer dimensions are capped by the active WebGL texture, renderbuffer, and viewport limits. Maximum quality can be demanding on GPUs with limited memory. These targets do not guarantee a particular output resolution, frame rate, or GPU memory requirement.

## Publishing

Merging or pushing a change to `main` triggers the **Deploy GitHub Pages** workflow. It installs dependencies, builds with the repository base path, and publishes the generated `dist/` output to `gh-pages`. The workflow can also be started manually from GitHub Actions.

CI verification and visual/device verification are separate. A successful build and deployment prove that the automated workflow completed; they do not prove the live GPU rendering looks correct or performs well.
