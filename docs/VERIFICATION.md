# Verification status

## Current source revision

- **Default branch:** `main`
- **Merged change:** [PR #7 — Kerr spacetime and plasma emission](https://github.com/Rajarshi-labs/NEURALVERSE/pull/7)
- **Main commit:** [`207eaa3`](https://github.com/Rajarshi-labs/NEURALVERSE/commit/207eaa3edec07693f8430512d281c04ea1e2e1df)
- **CI run:** [50961378679](https://github.com/Rajarshi-labs/NEURALVERSE/actions/runs/50961378679) — completed successfully on the merged `main` commit.

## Automated checks

The CI workflow runs the following checks:

1. Installs project dependencies.
2. Validates the GLSL shader program pairs with `glslangValidator`.
3. Runs TypeScript type checking.
4. Runs the Vitest unit-test suite.
5. Creates a production Vite build.

The Kerr implementation's test suite includes horizon and ISCO limits, local ZAMO-to-Carter constant conversion, separated radial and polar potentials, finite numerical integration, repeated equatorial disk crossings, and plasma-model evolution and output bounds.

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
- CI does not measure GPU memory, FPS, thermal stability, or browser visual quality on the target laptop.
- Runtime compilation, screenshot review, context-loss recovery, and performance testing still require browser/device testing.

## Rendering presets

- **MAXIMUM 4K · KERR:** internal target up to 3840 × 2160, with up to 8,192 Mino-parameter integration steps per ray.
- **BALANCED KERR:** internal target up to 1920 × 1080, with up to 4,096 steps per ray.

Actual drawing-buffer dimensions are capped by the active WebGL texture, renderbuffer, and viewport limits. Maximum quality can be too demanding for a 4 GB GPU.

## Publishing

The live GitHub Pages site is served from the `gh-pages` branch. A successful source-branch CI run does not automatically publish the latest source. Rebuild and publish from the merged `main` branch using the commands in the README, then inspect the browser output.
