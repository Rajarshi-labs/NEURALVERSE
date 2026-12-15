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
XOR samples + full-batch Adam (learning rate 0.01)
          |
          v
Dedicated training Worker
          |
          v
MLP forward pass / loss / backpropagation
          |
          v
Snapshot { weights, biases, weightGradients, preActivations, activations, loss, accuracy, epoch }
          |
          +------> React inspector and metric readouts
          |
          +------> Three.js field: 99 neural units in spherical layer volumes, 2,144 lit axon tubes, strongest-three overview selection, focused dendritic morphology, forward signals, reverse gradient pulses, depth particles and restrained filmic post-processing
```

The snapshot is the source of truth. The visual scene must not synthesize fake weights, activations, gradients or loss values. Forward signal intensity is derived from the source neuron's activation and that edge's weight; reverse signal intensity is derived from the corresponding measured weight gradient. Selecting a neuron opens a contextual trace of its pre-activation (`z`), bias, activation and incoming weights. Each hidden layer distributes neurons through the interior of a 3D spherical volume, not a flat disc or hollow shell. The overview renders the strongest three incoming weights for each target neuron; clicking a neuron reveals every connected incoming/outgoing path and its own branching morphology. A scripted camera flight introduces the scene, then free-flight controls (WASD, mouse-look, R/F vertical movement and scroll dolly) let the user move through it. Clicking a node interrupts flight and moves the camera close to that neuron.

## Model definition

- Topology: 2 input neurons, three hidden layers of 32 neurons each, and 1 output (99 neurons, 2,144 trainable weights).
- Task: XOR binary classification.
- Hidden activation: tanh; output activation: sigmoid.
- Loss: binary cross-entropy.
- Initialization: Xavier uniform weights with zero biases.
- Optimization: full-batch backpropagation with Adam (β1 = 0.9, β2 = 0.999).
- Learning rate: fixed at 0.01 for this experiment.
- Execution: a dedicated worker; rendering/UI remains on the main thread.

This is an educational, inspectable model, not a claim of frontier AI capability.

## Dependency rules

- `App.tsx` may import either mode entry point.
- `mode-a/**` must not import `mode-b/**`; `mode-b/**` must not import `mode-a/**`.
- Mode-independent infrastructure belongs in `engine/**` or `components/**`.
- Keep WebGL lifecycle ownership inside scene components. Always dispose geometries, materials, renderers, observers, listeners and animation frames on unmount.
- Keep expensive training and future data processing off the UI thread.
- The training worker uses a run token and an acknowledged pause/reset path. Once the pause acknowledgement is posted, no older scheduled callback can perform another optimizer step.

## Future backend seam

When Mode A needs larger models, implement a versioned training/inference API with typed request/response payloads and WebSocket progress updates. Keep provider credentials server-side. A remote model backend must be optional; the local XOR lab should remain independently usable.