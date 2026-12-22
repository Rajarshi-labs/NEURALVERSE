# Project audit

**Audit date:** 2026-12-22  
**Repository:** `Rajarshi-labs/NEURALVERSE`  
**Baseline audited:** `main` at `a35653b43e3270eebd4618b6bd1fd3b74e2d1a09`

This audit separates source-level findings and automated checks from browser/GPU results. A passing build is not treated as proof of visual quality, physical accuracy, or target-device performance.

## Repository and governance

- `main` is the default branch and is protected.
- GitHub's automatic delete-head-branches setting is enabled.
- The expected remote branches are `main` (source) and `gh-pages` (the current Pages publishing target).
- The merged-branch cleanup workflow only removes unprotected, same-repository branches associated with merged pull requests targeting `main`, while preserving the default branch, `gh-pages`, protected branches, and branches used by open pull requests.
- `gh-pages` is intentionally retained until the Pages publishing configuration is migrated to artifact-based GitHub Actions deployment and verified. Deleting it before that migration could take the live site offline.

## Findings corrected in this audit

1. **Non-reproducible installs:** the repository did not contain a dependency lockfile and CI used `npm install`. A version-3 `package-lock.json` is now committed, and CI and Pages publishing use `npm ci` with npm caching.
2. **Incomplete shader coverage:** the validation script checked the active Kerr shader and 4D/inline shader programs but did not compile the retained Schwarzschild reference pair. The reference vertex and fragment shaders are now included in GLSL validation.
3. **WebGL context loss:** the render loop had no application-level pause/resume handling. It now pauses on `webglcontextlost` and restarts after `webglcontextrestored`, with a user-visible status. Actual restoration still needs browser/device testing.
4. **Misleading approach copy:** the interface called the 4D scene transition a horizon crossing even though it is triggered at an observer distance of 7.5 M, outside the Kerr event horizon. The action now describes entering the 4D field, the approach state is named accurately, and the displayed spin value follows the selected control.

## Architecture reviewed

- **Runtime entry:** React mounts `SpacetimeExperience`, which owns the renderer, phase transitions, user input, plasma updates, quality selection, and animation lifecycle.
- **Active black-hole renderer:** `KerrShader.ts` traces backward rays through a finite Kerr geodesic integration and samples disk emission at equatorial crossings.
- **Plasma:** `plasmaSimulation.ts` supplies a 64 × 64 periodic, Newtonian, incompressible resistive-MHD local patch. It is not global 3D GRMHD and is not evolved self-consistently in the Kerr metric.
- **Four-dimensional scene:** `TesseractWorld.ts` constructs 16 vertices, 32 edges, 24 square faces, eight cubic cells, six coordinate-plane rotations, a perspective projection, and a hypersphere cross-section.
- **Legacy reference:** the Schwarzschild shader/geodesic modules remain as reference code and tests; the active application imports the Kerr renderer.
- **Resource cleanup:** the controller cancels its animation frame, disconnects its resize observer, removes input/context listeners, disposes post-processing resources, disposes the renderer, and removes its canvas on unmount.

## Verification coverage

The CI workflow runs:

1. `npm ci` against the committed lockfile.
2. Scan the locked dependency graph with `npm audit --audit-level=high`.
3. GLSL syntax/link validation for named and inline shader pairs.
4. TypeScript type checking.
5. Vitest unit tests.
6. A production Vite build.

The numerical tests cover Kerr horizon/ISCO calculations, local ZAMO-to-Carter constants and separated potentials, finite RK4 evolution, Schwarzschild reference behavior, plasma state bounds/evolution, render-size limits, camera damping, and tesseract topology/projection properties.

## Remaining work that requires real browser or hardware access

These are deliberately not marked complete by source review alone:

- Test current Chrome and Edge with WebGL 2 enabled; inspect both scenes visually at multiple viewport sizes.
- Trigger actual WebGL context loss and restoration and verify that all Three.js/post-processing resources recover on supported drivers.
- Measure frame time, GPU memory, temperatures, and stability on the target RTX 3050 at balanced and maximum settings. The 4K mode is a high-cost target; no FPS guarantee is made.
- Add browser automation for scene transitions, camera input, W/T controls, preset save/restore, and keyboard navigation.
- Test keyboard-only operation, screen-reader announcements, focus order, and reduced-motion behavior.
- Compare representative Kerr ray paths and rendered images against independent reference solutions over documented spin/inclination ranges.
- A global 3D GRMHD accretion flow, fully relativistic plasma evolution, polarized radiative transfer, and an infinite photon-subring solution are separate research-scale projects, not small cleanup tasks.

## Release decision

The automated source/build pipeline can be considered complete only after the audit branch's pull-request checks pass. Browser/GPU release verification remains open until the checks above are performed on actual browsers and hardware.
