# Graphics and GPU engineering policy

## Current renderer

Release 0.1.0 uses Three.js `WebGLRenderer` with a WebGL 2 path. Mode A is a real-time 3D scene rather than a video: its 99 neural units and 2,144 weighted connections are generated from the model topology. Each hidden layer distributes neuron positions through the interior of a 3D spherical volume instead of a flat plane or hollow shell. Weighted paths are merged into fine, surface-lit tube geometry. The overview limits visible paths to the strongest three actual incoming weights per target neuron; clicking a neuron reveals all its incident connections and its own branching morphology. Forward pulses are driven by activation × weight, while reverse pulses are driven by the measured gradient during training. A scripted camera flight, free-flight controls, depth particles, restrained high-threshold bloom, color fringing, vignette and subtle film grain provide the cinematic presentation. The model trains separately in a Web Worker; rendering does not perform the learning.

## WebGPU

WebGPU is a planned progressive enhancement. A capability probe can establish whether `navigator.gpu` is exposed, but availability alone does not mean this project is using WebGPU. A future WebGPU backend must:

1. Initialize asynchronously and handle adapter/device failure.
2. Keep a WebGL 2 path available.
3. Test shader and resource parity across both renderers.
4. Handle device loss and renderer recreation.
5. Be measured on real Windows, macOS, Android and iOS hardware.
6. Avoid using GPU-compute APIs to claim work that still runs on the CPU.

## Performance rules

- Cap device pixel ratio and permit adaptive render scale.
- Prefer instancing and batched geometry for large repeated populations.
- Avoid unbounded allocations in animation loops.
- Dispose GPU resources and event listeners on unmount.
- Pause or reduce rendering when the tab is hidden.
- Respect `prefers-reduced-motion`.
- Monitor frame time, not just reported FPS.
- Profile thermal throttling on long mobile sessions.

## Fallbacks

A browser without WebGL 2 receives a CSS fallback surface and usable application shell. The production app should not fail merely because a GPU feature is missing. A CPU/WASM model runtime remains a separate concern from WebGL rendering.

## Honesty requirements

- WebGL rendering is not the same as GPU-based AI training.
- A `navigator.gpu` check is not evidence that WebGPU rendering is active.
- Do not advertise million-particle support until measured on defined reference hardware.
- Do not promise a fixed frame rate across unknown consumer hardware.