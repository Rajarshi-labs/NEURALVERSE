# Architecture

## Application flow

The active application is mounted through this component chain:

```text
src/main.tsx
  └── src/App.tsx
        └── src/spacetime/SpacetimeExperience.tsx
              ├── KerrShader.ts
              ├── plasmaSimulation.ts
              └── TesseractWorld.ts
```

The experience has two sequential environments: a black-hole approach scene and a tesseract-based four-dimensional scene. The React controller manages the phase transition, camera state, user input, rendering lifecycle, quality preset, and temporal controls.

The earlier neural-network prototype is not part of the active application.

## Runtime responsibilities

1. **Application shell** — `main.tsx` mounts React; `App.tsx` selects the spacetime experience.
2. **Experience controller** — `SpacetimeExperience.tsx` creates the WebGL renderer, manages camera and scene state, routes input, updates the plasma texture, and selects rendering quality.
3. **Kerr renderer** — `KerrShader.ts` contains the GLSL 3.0 full-screen vertex and fragment shaders. The fragment shader constructs an observer ray, derives conserved photon quantities, integrates the Kerr path, evaluates disk crossings, and shades the observed emission.
4. **Plasma model** — `plasmaSimulation.ts` evolves a bounded 2D local disk-patch model on the CPU. Its density, temperature, magnetic-field, and current data are uploaded to the renderer as a texture.
5. **Four-dimensional geometry** — `TesseractWorld.ts` defines the tesseract, six coordinate-plane rotations, perspective projection, W-coordinate cross-sections, temporal state, and free-flight camera.
6. **Render sizing and motion** — `renderResolution.ts` bounds internal render dimensions; `cameraSmoothing.ts` provides frame-rate-independent camera damping.

## Kerr ray path

The observer camera defines a direction for each output fragment. The shader converts that local direction into conserved Kerr photon quantities using a zero-angular-momentum-observer (ZAMO) frame, then integrates the separated radial and polar equations in Boyer–Lindquist coordinates with a finite Mino-parameter step budget.

The calculation includes a spin-dependent outer horizon, frame dragging, and a prograde disk inner edge based on the Kerr ISCO. The ray tracer detects repeated equatorial-plane crossings. Crossings inside the central disk cavity do not immediately terminate the ray, allowing a finite set of higher-order disk images to form.

The shader uses explicit termination conditions and finite iteration limits. Near-critical trajectories can consume most of the available budget and reduce frame rate.

## Plasma-to-image path

`ShearingBoxMHD` is a reduced periodic 2D incompressible resistive-MHD disk-patch model. It evolves vorticity and magnetic vector potential, derives in-plane velocity and magnetic fields, and transports density and temperature with diffusion and relaxation.

The current runtime uses a 64 × 64 grid. The local state is uploaded to a GPU texture and sampled at the ray-traced emission location. The Kerr shader combines that state with analytic radial profiles, circular-emitter kinematics, approximate frequency shifts, a thermal-synchrotron-inspired emissivity, and a finite optical-depth treatment.

This is a reduced Newtonian local-patch model, not a global 3D GRMHD simulation evolved in the Kerr metric.

## Four-dimensional geometry

A tesseract is defined by the 16 sign combinations of four coordinates. It has 32 edges and eight cubic three-dimensional cells.

The implementation rotates the geometry in all six coordinate planes:

- XY, XZ, and YZ — rotations among the displayed spatial coordinates.
- XW, YW, and ZW — rotations involving the fourth spatial coordinate.

The transformed points are perspective-projected into the 3D scene. W selects a spatial cross-section; T is a separate parameter that selects and animates deterministic geometric states.

## Lifecycle and performance

- Renderer resources, shader materials, geometries, post-processing passes, controls, event listeners, observers, and animation frames are disposed when the experience unmounts.
- The render loop pauses when the browser reports WebGL context loss and resumes after a restoration event; this recovery path still needs browser/device validation.
- The black-hole environment uses a bounded internal render resolution because geodesic integration runs per fragment.
- Maximum render dimensions are limited by the browser and active WebGL device.
- The 2D plasma update is deliberately bounded; increasing its grid size raises CPU and texture-upload cost.
- Browser/GPU performance is not inferred from CI success. Frame time, memory use, and thermal behaviour require device testing.

## Legacy code

The repository retains the earlier Schwarzschild implementation and related tests as reference material. The active experience imports `KerrShader.ts`; the legacy files are not the active black-hole renderer.
