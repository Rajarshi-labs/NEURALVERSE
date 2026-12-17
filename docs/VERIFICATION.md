# Verification status

## Source branch

- **Default branch:** `main`
- **Squash-merge commit:** `563d52a86d8891a20ffcebfe89f48cc2714585c2`
- **Merged pull request:** [PR #1](https://github.com/Rajarshi-labs/NEURALVERSE/pull/1)

The source candidate immediately before merge, `a5d70129597d06c56e159ca6fb42be05e0b47316`, passed GitHub Actions:

- [CI run 49997665072](https://github.com/Rajarshi-labs/NEURALVERSE/actions/runs/49997665072) — successful.

The run completed:

1. Dependency installation.
2. GLSL shader-pair syntax validation using `glslangValidator`, including named and inline runtime shader pairs.
3. TypeScript type checking.
4. Unit tests for tesseract topology, fixed-W slices, six-plane 4D rotations, projection, and hypersphere cross-section math.
5. Production Vite build.

## Published preview

The GitHub Pages publishing branch was cleaned and deployed successfully:

- **Last published commit:** `cced440bfb0170e4383103208d643285ef040a1c`
- [Pages deployment run 49996222217](https://github.com/Rajarshi-labs/NEURALVERSE/actions/runs/49996222217) — successful.
- [Open the published experience](https://rajarshi-labs.github.io/NEURALVERSE/)

**Publishing note:** the published website is a static build from the earlier source state. Rebuild and republish from the latest `main` branch using the steps in the README after source changes.

## What CI does not prove

- `glslangValidator` syntax checks do not replace runtime compilation on every browser/WebGL driver.
- TypeScript and unit tests do not prove visual correctness of the rendered scene.
- No universal FPS, frame-time, VRAM, or thermal result can be inferred from CI.
- The black-hole renderer remains a Schwarzschild-inspired approximation, not a validated Kerr or full general-relativity solver.
- The 4D scene presents projections and cross-sections of a mathematical model; it is not a literal view of four spatial dimensions.

## Manual release gate

Before describing the experience as production-ready:

1. Open the current candidate in current Chrome and Edge builds with WebGL 2 enabled.
2. Inspect the black-hole approach, scene transition, tesseract geometry, W-slice, T playback, and camera controls.
3. Check console output, WebGL context loss/recovery, window resizing, and fullscreen transitions.
4. Measure frame time, GPU memory behaviour, and thermal stability on the target laptop and at least one lower-performance device.
5. Repeat the review after any shader, render-resolution, or camera changes.

## Run locally

```powershell
git switch main
git pull origin main
npm.cmd install
npm.cmd run dev
```
