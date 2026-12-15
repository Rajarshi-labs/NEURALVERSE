# NEURALVERSE

**Two independent computational worlds. One interactive universe.**

NEURALVERSE is an experimental WebGL platform for exploring artificial intelligence and generative digital environments. The first development slice ships the application shell and **Mode A — Real Intelligence**. **Mode B — Artificial Universe** has its own route and product boundary, but its independent simulation engine is intentionally scheduled as the next milestone.

> The first live model is a real, browser-side 2–32–32–32–1 multilayer perceptron trained on XOR. The displayed activations and weights are read from the model state; they are not fabricated for the visualization.

## Current release: 0.1.0

- Cinematic landing page with a custom Three.js/WebGL neural field.
- Separate entry points for Real Intelligence and Artificial Universe.
- Full-screen, spatial 3D neural workspace; the network is the interface rather than a dashboard illustration.
- A guided cinematic camera flight that transitions into free-flight navigation (WASD + mouse drag, R/F vertical movement).
- Hidden layers are distributed through real 3D spherical volumes rather than flat planes.
- Weighted connections are fine 3D axon filaments with surface lighting. The overview shows the strongest three actual incoming weights per neuron; selecting a neuron reveals its full connected paths and branching morphology.
- Forward signal pulses follow active weighted paths; reverse amber pulses show measured gradients while training.
- Real MLP with tanh hidden layers, a sigmoid output, Xavier initialization, full-batch backpropagation and Adam optimization, trained in a dedicated Web Worker.
- Contextual neuron trace: weighted input, bias, activation and incoming weights from the live model snapshot.
- Minimal live HUD with XOR input selection, train/pause/reset and live epoch, loss, accuracy and output.
- Pause is worker-acknowledged: after the pause acknowledgement, the worker cannot advance or publish another training epoch.
- Reduced-motion support, mobile layout, WebGL initialization fallback and resource cleanup.
- Separate docs for architecture, graphics decisions and the release roadmap.

## Requirements

- Node.js **22.12+** (Vite 8 requirement).
- npm 10+ recommended.
- A browser with WebGL 2 for the full 3D experience. A compatible GPU driver is required for hardware acceleration.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. The development server binds to `0.0.0.0` so it can also be opened from another device on the same network.

## Quality checks

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

The GitHub Actions workflow runs type checking, unit tests and a production build on pushes and pull requests.

## Controls

### Home
- **Enter Real Intelligence** or press `A` to open Mode A.
- **Artificial Universe** or press `B` to open the Mode B development preview.
- Use **Immersive** to request browser fullscreen. Press Escape to exit.

### Mode A
- The opening camera sequence flies through the 3D neural volumes; press any movement key or drag to take control early.
- Use `W A S D` to fly, drag the mouse to look, `R / F` to move vertically, and the scroll wheel to move along the viewing direction.
- Click a neuron to move the camera toward it and inspect its weighted input (`z`), bias, signed activation and incoming weights.
- Choose one of the four XOR inputs to change the live forward pass.
- Start / pause backpropagation training. Reset restores the seeded model.

## Architecture

```text
src/
  App.tsx                      Application shell and world routing
  components/NeuralBackdrop    Landing WebGL neural field
  mode-a/CinematicNetworkCanvas.tsx  Live 3D neural field, fly-through and post-processing
  engine/mlp.ts                Actual MLP forward/backpropagation
  engine/training.worker.ts    Isolated training loop
  engine/capabilities.ts       Non-invasive WebGL 2 / WebGPU capability probe
  mode-a/                      Independent Real Intelligence experience
  mode-b/                      Reserved for the independent generative engine
  styles/global.css            Visual system and responsive layouts

docs/
  ARCHITECTURE.md
  GRAPHICS.md
  ROADMAP.md
  VERIFICATION.md
```

Mode A and Mode B must not import one another. Shared code belongs in `src/engine` or `src/components` only when it is genuinely mode-agnostic.

## Graphics policy

The production renderer in this release is Three.js `WebGLRenderer` (WebGL 2). WebGPU is a progressive enhancement target, not a requirement for accessing the product. Do not claim WebGPU compute is active until a real backend has been implemented, selected, and tested on supported browsers. Likewise, do not interpret the 3D rendering of the MLP as the computation itself: the MLP runs in a Web Worker; Three.js visualizes its real state.

## Deployment

This is a Vite static application. Build with `npm run build` and publish the `dist/` directory through Netlify, GitHub Pages (with the correct base path), Cloudflare Pages or another static host. No API keys or backend service are needed for the current XOR experiment.

## Known limitations in 0.1.0

- The current training model is a 2–32–32–32–1 MLP (99 neurons and 2,144 trainable connections) trained on four XOR samples. It is a real, inspectable neural network, but not a general-purpose deep-learning platform or a large-model training environment.
- The forward signal animation visualizes source activation multiplied by the corresponding live weight; reverse amber pulses visualize the measured weight gradients during training. These are explanatory visual encodings of the forward and backward passes, not a physical simulation of electrons.
- Mode B is a separate coming-soon experience. Its procedural simulation engine has not shipped yet.
- GitHub Actions validates dependencies, TypeScript, unit tests and the production bundle. A manual browser/GPU compatibility matrix is still required before calling the experience production-ready.
- GPU performance varies by browser, driver, device thermal state and screen resolution. Quality scaling and compatibility fallbacks are required for a stable public release.

## License

MIT. See [LICENSE](./LICENSE).