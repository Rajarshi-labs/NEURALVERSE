# Milestones

## 0.1.0 — Foundation + Mode A vertical slice (current)

- [x] App shell and world selection.
- [x] Immersive/fullscreen entry and exit.
- [x] WebGL 2 landing field.
- [x] Full-screen spatial 3D neural workspace.
- [x] Actual XOR MLP with full-batch Adam optimization and worker-based training.
- [x] Scripted cinematic camera introduction, free-flight controls and node focus/selection.
- [x] Model-driven synaptic signals and neuron computation trace (z, bias, signed activation, incoming weights).
- [x] 2–32–32–32–1 model with tanh hidden layers and Xavier initialization.
- [x] Cinematic post-processing: high-threshold bloom, atmospheric particles, vignette and restrained film grain.
- [x] Weighted 3D axon filaments with model-driven forward pulses and gradient-driven reverse pulses.
- [x] Three-dimensional spherical layer volumes and strongest-three overview connectivity, with full local connectivity and dendrites on neuron selection.
- [x] Worker pause/reset run-token handling and automated pause regression test.
- [x] Minimal live HUD with input sample, train/pause/reset and live metrics.
- [x] Responsive layouts and reduced-motion handling.
- [x] Documentation and CI workflow.
- [x] Dependency-resolved build and test run on CI.
- [ ] Real GPU/browser matrix verification.

## 0.2.0 — Mode A hardening

- [ ] Browser E2E tests for scene controls and WebGL worker lifecycle.
- [ ] Context-loss and context-restoration UI.
- [ ] GPU capability report surfaced in diagnostics.
- [ ] Model export/import and deterministic experiment presets.
- [ ] Configurable network topologies and selectable learning experiments.
- [ ] More datasets beyond XOR, including non-linear and multi-class examples.
- [ ] Step-by-step forward pass and backpropagation/gradient inspection.
- [ ] Model export/import and deterministic experiment presets.
- [ ] Accessibility pass for all controls and overlays.

## 0.3.0 — Mode B engine foundation

- [ ] Independent scene manager and renderer lifecycle.
- [ ] Procedural geometry and material graph.
- [ ] GPU particle simulation with a measured fallback.
- [ ] Gravity/attractor controls.
- [ ] Shader experiment presets.
- [ ] World-specific camera and interaction system.

## 0.4.0 — Mode B creative suite

- [ ] Save/share experiment parameters.
- [ ] Multiple procedural worlds.
- [ ] Audio-reactive visualization as an optional layer.
- [ ] Performance tiers and render-quality controls.

## 1.0.0 — Production release

- [ ] Full browser/device QA matrix.
- [ ] WebGPU backend only after parity and stability verification.
- [ ] Security and privacy review.
- [ ] Error and performance telemetry with privacy-conscious defaults.
- [ ] Deployment and operational documentation.