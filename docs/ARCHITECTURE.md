# Architecture and system boundaries

## Product topology

NEURALVERSE has one application shell and two strictly independent worlds:

- **Mode A — Real Intelligence:** trainable models, neural topology, inference, activation and parameter inspection.
- **Mode B — Artificial Universe:** a future independent generative art and simulation environment.

The worlds share routing, design tokens, capability detection, asset lifecycle conventions and accessible controls. They do not share simulation state or import each other's modules.

## Runtime layers

1. **Application shell:** React, navigation, immersive/fullscreen handling, global error boundaries (planned), route selection.
2. **Experience layer:** each mode owns its scene, controls, state and feature logic.
3. **Graphics layer:** Three.js scene/camera/materials and WebGL 2 renderer for this release.
4. **Compute layer:** Mode A's MLP trains in a module Web Worker. A future model runtime may be browser-based or backed by a Python/PyTorch service; this must not be conflated with graphics rendering.
5. **Device layer:** browser APIs, GPU driver, WebGL context, worker support and optional WebGPU capability.

## Mode A data flow

```text
XOR samples + learning rate
          |
          v
Dedicated training Worker
          |
          v
MLP forward pass / loss / backpropagation
          |
          v
Snapshot { weights, biases, preActivations, activations, loss, accuracy, epoch }
          |
          +------> React inspector and metric readouts
          |
          +------> Three.js neurons, weighted edges and travelling signal markers
```

The snapshot is the source of truth. The visual scene must not synthesize fake weights, activations or loss values. Connection signal intensity is derived from the source neuron's activation and that edge's weight. Selecting a neuron opens a contextual trace of its pre-activation (`z`), bias, activation and incoming weights. The camera focuses the selected node; orbit, pan and zoom provide spatial navigation.

## Model definition

- Topology: 2 input neurons, 8 neurons in hidden layer 1, 8 neurons in hidden layer 2, 1 sigmoid output.
- Task: XOR binary classification.
- Loss: binary cross-entropy.
- Optimization: stochastic gradient descent over shuffled examples.
- Learning rate: interactive range 0.05–1.80.
- Execution: a dedicated worker; rendering/UI remains on the main thread.

This is an educational, inspectable model, not a claim of frontier AI capability.

## Dependency rules

- `App.tsx` may import either mode entry point.
- `mode-a/**` must not import `mode-b/**`; `mode-b/**` must not import `mode-a/**`.
- Mode-independent infrastructure belongs in `engine/**` or `components/**`.
- Keep WebGL lifecycle ownership inside scene components. Always dispose geometries, materials, renderers, observers, listeners and animation frames on unmount.
- Keep expensive training and future data processing off the UI thread.

## Future backend seam

When Mode A needs larger models, implement a versioned training/inference API with typed request/response payloads and WebSocket progress updates. Keep provider credentials server-side. A remote model backend must be optional; the local XOR lab should remain independently usable.