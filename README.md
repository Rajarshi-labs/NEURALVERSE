# NEURALVERSE

**Two independent computational worlds. One interactive universe.**

NEURALVERSE is an experimental WebGL platform for exploring artificial intelligence and generative digital environments. The first development slice ships the application shell and **Mode A — Real Intelligence**. **Mode B — Artificial Universe** has its own route and product boundary, but its independent simulation engine is intentionally scheduled as the next milestone.

> The first live model is a real, browser-side 2–8–8–1 multilayer perceptron trained on XOR. The displayed activations and weights are read from the model state; they are not fabricated for the visualization.

## Current release: 0.1.0

- Cinematic landing page with a custom Three.js/WebGL neural field.
- Separate entry points for Real Intelligence and Artificial Universe.
- Interactive 3D neural network with orbit camera, zoom and node selection.
- Real sigmoid MLP with backpropagation and stochastic sample ordering.
- XOR training in a dedicated Web Worker so the interface remains responsive.
- Live loss, accuracy, epoch, inference and activation readouts.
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
- Drag the 3D canvas to orbit.
- Scroll to zoom.
- Click a neuron to inspect its activation and bias.
- Choose an XOR input sample to inspect the model output.
- Start / pause training and adjust the learning rate.
- Reset restores the initial seeded model state.

## Architecture

```text
src/
  App.tsx                      Application shell and world routing
  components/NeuralBackdrop    Landing WebGL neural field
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

- The current training model is deliberately small and educational; it is not a general-purpose deep-learning platform.
- Mode B is a separate coming-soon experience. Its procedural simulation engine has not shipped yet.
- The isolated authoring environment could not complete `npm install`, so a dependency-resolved Vite build and real-browser GPU render remain unverified here. GitHub Actions is configured to run the project checks after push.
- GPU performance varies by browser, driver, device thermal state and screen resolution. Quality scaling and compatibility fallbacks are required for a stable public release.

## License

MIT. See [LICENSE](./LICENSE).