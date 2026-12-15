# Architecture — spacetime experience

## Product boundary

The `spacetime-experience` branch changes Mode A from a network-diagram renderer to one immersive experience with two sequential environments:

1. **Black-hole approach:** a GLSL 3.0 full-screen ray-integration scene.
2. **Tesseract corridor:** a Three.js scene generated from a four-dimensional hypercube and a sequence of W-coordinate slices.

Mode B remains independent and is not coupled to either spacetime environment.

## Runtime layers

1. **Application shell:** React routes, browser fullscreen handling and experience entry point.
2. **Experience controller:** `SpacetimeExperience.tsx` owns the worker, scene lifecycle, UI controls, observer controls and phase switching.
3. **Black-hole renderer:** `SchwarzschildShader.ts` contains the vertex and fragment shaders. The fragment shader integrates a ray path and shades the sky, capture region and accretion-disk intersection.
4. **4D geometry renderer:** `TesseractWorld.ts` creates the hypercube, performs 4D plane rotations, projects into 3D and updates the temporal corridor.
5. **Learning compute:** the XOR MLP runs in a dedicated worker. It is independent of the graphics renderer.

## Black-hole ray path

The camera begins with a short, interruptible approach sequence. The camera origin and ray direction are derived from the observer yaw, pitch and distance. Pointer drag or scroll takes control immediately. The fragment shader first estimates the ray impact parameter. Rays outside the strong-lensing region return the procedural sky directly; the remaining rays are numerically advanced through a Schwarzschild-inspired central-force approximation, detect capture near the horizon, test for an accretion-disk plane crossing, and shade the first visible result. A brief full-screen fade masks the scene switch between the black-hole field and the tesseract corridor.

The renderer provides an educational visual approximation. It does not implement a full general-relativistic Kerr geodesic solver, spin parameter, polarisation transport, full radiative transfer or the DNGR renderer used for the film.

## Tesseract geometry

The hypercube is defined by all 16 sign combinations of four coordinates. Edges are pairs of vertices that differ in exactly one bit, giving 32 edges.

The transformation applies six plane rotations:
- XY, YZ, XZ — rotations within the three displayed spatial coordinates.
- XW, YW, ZW — rotations involving the fourth coordinate.

The rotated 4D point is perspective-projected into 3D. For the corridor, 19 W values are sampled. Each sample generates an eight-vertex cube with 12 edges and six faces. Translucent faces and fibres between matching vertices provide continuity between slices. The slider controls which W-slice is emphasised.

## Learning bridge

The worker emits model snapshots with activations, gradients, loss, accuracy and epoch. The experience derives bounded scalar values from the measured activation and gradient magnitudes and uses them to modulate shader brightness and four-dimensional rotation parameters.

The model does not generate the gravitational field or the 4D topology. The graphics engine does not perform training. These are separate systems connected by a narrow, explicit data bridge.

## Lifecycle and performance

- The renderer, shader materials, geometries, composer, controls, observers, event listeners and animation frame are disposed on unmount.
- The black-hole scene uses a capped internal render resolution because ray integration is evaluated per fragment.
- Tesseract edges, vertices, panels and temporal fibres use instanced or buffered geometry.
- The training worker remains off the UI thread.
- Physical-GPU performance is not inferred from CI success; frame time and thermal behaviour require device testing.
