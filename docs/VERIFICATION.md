# Verification record — 0.1.0

This is an honest record of what was and was not verified in the authoring environment.

## Verified locally

- All 10 TypeScript/TSX source files passed a TypeScript `transpileModule` syntax scan with zero diagnostics.
- The core computation modules (`mlp.ts`, `training.worker.ts`, `capabilities.ts`) passed standalone strict TypeScript checking using the installed TypeScript compiler.
- The deterministic 2–8–8–1 XOR MLP was run for 8,000 epochs at learning rate 0.8 with seed 7. It reached 100% accuracy; final predictions were approximately 0.0001, 0.9999, 0.9999 and 0.0003 for the four XOR rows, and the final cross-entropy loss was approximately 0.000167.
- The worker and UI are wired around snapshots that contain the actual model's weights, biases, activations, loss, accuracy and epoch.

## Not verified in this environment

- `npm install` timed out in the isolated authoring environment, so the Vite production build and Vitest suite could not be run here.
- No browser-based WebGL 2 rendering test was possible in the isolated environment. A real GPU/browser QA pass is still required.
- WebGPU is not implemented as an active renderer or compute backend in 0.1.0. The project deliberately ships on the WebGL 2 path first.

## Required next checks

Run `npm install`, `npm run typecheck`, `npm test` and `npm run build` locally or in GitHub Actions. Then open the app in current Chrome/Edge/Safari and test on the RTX 3050 laptop plus at least one integrated-GPU desktop and one mid-range Android device. Record actual frame-time and thermal results before setting performance claims.