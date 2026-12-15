# Verification record — spacetime experience draft

## Verified in GitHub Actions

The current draft PR head `0862a8728d094d336ac6e1e67c0c1bc8b062e825` passed the repository CI workflow:
- Dependency installation.
- Strict TypeScript checking.
- Unit tests, including tesseract topology, norm-preserving 4D rotations and finite projection.
- Production Vite build.

Run: [GitHub Actions 49558822644](https://github.com/Rajarshi-labs/NEURALVERSE/actions/runs/49558822644)

## What the tests do not verify

- CI does not run the fragment shader on a physical WebGL 2 GPU. Runtime GLSL compilation and image output are not established by TypeScript or Vite build success.
- No browser screenshot or manual visual review of this branch has been captured yet.
- No measured FPS, frame-time, VRAM, thermal or long-session results are available for the RTX 3050 laptop.
- The black-hole shader is a Schwarzschild-inspired approximation, not a full Kerr metric solver or a reproduction of Interstellar's DNGR renderer.
- The 4D corridor is a 4D hypercube with genuine rotations and a 3D projection; it is not a literal fourth spatial dimension visible to a physical display.

## Local review

The changes are in the draft PR branch, not `main`:

```powershell
git fetch origin
git checkout spacetime-experience
npm.cmd install
npm.cmd run dev
```

Review the black-hole shader for valid compilation and visible lensing. The opening approach lasts about eight seconds and can be interrupted with drag or scroll. Double-click resets the observer. Scroll toward the horizon and press E to enter the tesseract, manipulate the W-slice, fly through with WASD/mouse, and verify Backspace returns to the black-hole field. Start and pause model training; confirm its epoch stops after pause acknowledgement.

## Release gate

Do not merge into `main` or describe the branch as production-ready until runtime shader compilation and the interactive scene have been inspected on the RTX 3050 laptop and performance/thermal behaviour has been measured.