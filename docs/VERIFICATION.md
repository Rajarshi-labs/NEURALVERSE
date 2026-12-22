# Verification status

## Kerr renderer candidate

- **Pull request:** [PR #7 — Kerr spacetime and plasma emission](https://github.com/Rajarshi-labs/NEURALVERSE/pull/7)
- **Source branch:** \`kerr-relativistic-renderer\`
- **Candidate commit:** \`a9075f8d790f55ab36b1092f7f22d76d3499f600\`
- **CI run:** [50961002097](https://github.com/Rajarshi-labs/NEURALVERSE/actions/runs/50961002097) — successful.

The candidate CI run completed:

1. Dependency installation.
2. GLSL validation of **7 shader program pairs**, including the active Kerr ray-tracing shader.
3. TypeScript type checking.
4. **54 unit tests across 7 test files**, including Kerr horizon/ISCO limits, ZAMO-to-Carter constants, separated radial and polar potentials, Kerr integration, plasma simulation evolution and output bounds.
5. Production Vite build.

## Implemented model

The active black-hole shader now traces Kerr null geodesics in Boyer–Lindquist coordinates using Carter constants derived from a local ZAMO tetrad. It uses a spin-dependent outer horizon and prograde ISCO, repeated equatorial crossings for a finite set of higher-order disk images, and a default spin of \(a_* = 0.94\).

The disk emission samples a reduced 64 × 64 periodic 2D resistive-MHD disk-patch simulation. The local solver evolves vorticity and magnetic vector potential, derives in-plane velocity and magnetic fields, and transports density and temperature. Its state is coupled to a semi-analytic thermal-synchrotron-inspired emission and optical-depth model.

## Explicit scientific limits

- The MHD patch is Newtonian and two-dimensional. It is **not** a global 3D GRMHD simulation and is not evolved in the Kerr metric.
- The emission model is not a full polarized radiative-transfer solver and does not include self-consistent electron thermodynamics, Faraday rotation/conversion or radiation feedback.
- The ray-step and disk-crossing budgets are finite. An infinite hierarchy of photon subrings is not claimed.
- The implementation is not the proprietary DNGR renderer used for *Interstellar*.

## What CI does not prove

- Shader syntax validation does not guarantee identical runtime behaviour on every WebGL driver.
- TypeScript and unit tests do not prove visual quality, astrophysical accuracy of every emitted pixel, or frame rate.
- No GPU memory, FPS, thermal-stability or browser visual-review result is inferred from CI.
- The candidate still requires visual inspection in Chrome/Edge and performance testing on the target GPU.

## Rendering presets

- **MAXIMUM 4K · KERR:** internal target up to 3840 × 2160, up to 8,192 Mino-parameter integration steps per ray.
- **BALANCED KERR:** internal target up to 1920 × 1080, up to 4,096 steps per ray.

Actual drawing-buffer size is capped by the active WebGL texture, renderbuffer and viewport limits. Maximum quality can be too demanding for a 4 GB GPU.

## Publishing

The live GitHub Pages site is served from the \`gh-pages\` branch. A successful source-branch CI run does not automatically mean the live site contains this candidate. Rebuild and publish from the merged \`main\` branch using the commands in the README, then inspect the live browser output.
