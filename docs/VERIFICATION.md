# Verification status

## Source candidate

- **Branch:** `spacetime-experience`
- **Verified source commit:** `44b1185603623b94b0caca2534760f412881585a`
- **GitHub Actions:** [CI run 49996145373](https://github.com/Rajarshi-labs/NEURALVERSE/actions/runs/49996145373) — successful.

The run completed these checks:

1. Dependency installation.
2. GLSL shader-pair syntax validation using `glslangValidator`, including named and inline runtime shader pairs.
3. TypeScript type checking.
4. Unit tests for tesseract topology, fixed-W slices, six-plane 4D rotations, projection, and hypersphere cross-section math.
5. Production Vite build.

## Published preview

The GitHub Pages deployment completed successfully after the publishing branch was cleaned:

- **Published commit:** `cced440bfb0170e4383103208d643285ef040a1c`
- [Pages deployment run 49996222217](https://github.com/Rajarshi-labs/NEURALVERSE/actions/runs/49996222217) — successful.
- [Open the published experience](https://rajarshi-labs.github.io/NEURALVERSE/)

The `gh-pages` branch contains only the static site entry point, favicon, runtime CSS/JavaScript assets, and `.nojekyll`. Source-only files and the old source map were removed.

A successful Pages deployment confirms that GitHub published the static artifact. It does not establish browser compatibility or visual correctness on every device.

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
git fetch origin
git switch spacetime-experience
git pull origin spacetime-experience
npm.cmd install
npm.cmd run dev
```
