# Verification record — 0.1.0 cinematic pass

This record separates automated code validation from real-device visual testing.

## Verified in GitHub Actions

- Commit [a604b65](https://github.com/Rajarshi-labs/NEURALVERSE/commit/a604b65b28d86704a6ee100114094555b6e174af) passed the CI workflow: dependency installation, strict TypeScript checking, unit tests and production Vite build.
- The test suite checks the 2–32–32–32–1 XOR model, bounded predictions, parameter updates and deterministic convergence after 8,000 training epochs (at least 3 of 4 XOR examples correct).
- The renderer, post-processing imports, custom shaders, fly controls and live-model bindings pass TypeScript checking and production bundling.
- The worker and UI exchange snapshots containing the actual model weights, biases, activations, pre-activations, loss, accuracy and epoch.

## Not verified in this environment

- No interactive browser screenshot or manual WebGL session has been captured for this update. The appearance, camera feel and shader output still need to be inspected in Chrome/Edge on the actual laptop.
- No measured frame-time, VRAM, thermal or long-session stability results are available for the RTX 3050 laptop.
- WebGPU is not implemented as an active renderer or compute backend. This release uses the WebGL 2 path.

## Required next checks

Run `git pull origin main`, then `npm.cmd install`, `npm.cmd run dev` and inspect the scene locally. Test the intro flight, WASD/mouse navigation, vertical movement, node selection, worker training and reset. Record actual frame-time and thermal results on the RTX 3050 before setting performance claims.