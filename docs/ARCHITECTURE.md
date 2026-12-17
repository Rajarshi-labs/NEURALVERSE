# Architecture

## Active application

The current `spacetime-experience` branch mounts one application flow:

```text
src/main.tsx
  └── src/App.tsx
        └── src/spacetime/SpacetimeExperience.tsx
              ├── SchwarzschildShader.ts
              └── TesseractWorld.ts
```

The active experience has two sequential environments: a black-hole approach scene and a tesseract-based 4D spatial scene. The React controller owns the phase transition, camera state, user controls, render lifecycle, and temporal UI.

The current app entry point does **not** mount the earlier neural-network workspace or start its XOR training worker. Legacy files under `src/mode-a`, `src/engine`, and `src/components` are retained from the earlier iteration but are not part of the active runtime.

## Runtime layers

1. **Application shell:** `main.tsx` mounts the React application; `App.tsx` selects the spacetime experience.
2. **Experience controller:** `SpacetimeExperience.tsx` owns the scene lifecycle, camera, controls, phase switching, W slider, T timeline, and rendering presets.
3. **Black-hole renderer:** `SchwarzschildShader.ts` contains the GLSL vertex and fragment shaders for the observer ray, gravitational-lensing approximation, capture region, procedural sky, and accretion-disk shading.
4. **4D geometry renderer:** `TesseractWorld.ts` defines the four-dimensional hypercube, six plane rotations, perspective projection, W-coordinate cross-sections, and temporal geometry.
5. **Post-processing:** Three.js passes provide the final compositing and restrained glow treatment.

## Black-hole ray path

The camera begins with a short, interruptible approach sequence. Observer yaw, pitch, and distance define the camera ray. Pointer drag or scroll can take control during the approach.

The fragment shader estimates the ray impact parameter. Rays outside the strong-lensing region can return the procedural sky directly; other rays are advanced through a Schwarzschild-inspired central-force approximation. The shader then evaluates capture, accretion-disk intersection, and lensed sky contributions.

This is an educational visual approximation. It does not implement a complete Kerr geodesic solver, spin parameter, polarisation transport, full radiative transfer, or the DNGR renderer used for the film.

## Tesseract geometry

A tesseract is represented by the 16 sign combinations of four coordinates. Its combinatorial structure contains 32 edges and eight cubic three-dimensional cells.

The implementation applies rotations in all six coordinate planes:

- XY, XZ, and YZ — rotations among the displayed spatial coordinates.
- XW, YW, and ZW — rotations involving the fourth spatial coordinate.

The transformed 4D points are perspective-projected into the 3D scene. A W-coordinate control changes the emphasized cross-section. The hypersphere field uses a normalized unit-radius slice relation:

`r(w) = sqrt(1 - w*w)`

The separate T parameter selects and animates deterministic states of the spatial geometry. It does not replace W.

## Lifecycle and performance

- Renderer resources, shader materials, geometries, post-processing passes, controls, event listeners, observers, and animation frames must be disposed when the experience unmounts.
- The black-hole environment uses a bounded internal render resolution because ray integration is evaluated per fragment.
- Repeated tesseract structures use buffered or instanced geometry where appropriate.
- The maximum render preset is limited by actual WebGL device capabilities.
- Browser/GPU performance is not inferred from CI success; frame time, memory use, and thermal behaviour require device testing.
