# Scientific scope and visualization model

NEURALVERSE is an interactive scientific-fiction visualization. It is not a physical simulation of a person perceiving extra dimensions, and it does not claim that additional spatial dimensions or time travel have been experimentally observed.

## Coordinates

The spatial object is described by four spatial coordinates:

`(x, y, z, w)`

The event-time parameter `t` is separate. The combined visualization therefore uses a four-dimensional spatial geometry whose state evolves through time:

`(x, y, z, w; t)`

The W slider changes the selected spatial cross-section. The T timeline changes the selected state of the rotating geometry and its associated visual field. Pausing T holds the main geometry in place; low-amplitude ambient shader motion remains active to keep the environment from appearing frozen.

## Tesseract

A tesseract is the four-dimensional analogue of a cube. Its combinatorial structure is:

- 16 vertices, represented by all sign combinations of four coordinates.
- 32 edges, connecting vertex pairs that differ in exactly one coordinate.
- 8 cubic three-dimensional cells.

The rendering rotates the object through all six coordinate planes:

`XY, XZ, XW, YZ, YW, ZW`

The resulting four-dimensional coordinates are projected into the three-dimensional scene with a perspective factor:

`s = D / (D - w)`

The implementation clamps the denominator near the projection singularity for numerical stability. The final screen image is a projection, not a direct view of four-dimensional space.

## Hypersphere cross-sections

A 4D hypersphere of radius `R` satisfies:

`x² + y² + z² + w² = R²`

At a fixed W-coordinate, the visible 3D cross-section is a sphere with radius:

`r(w) = sqrt(R² - w²)`

The interface normalizes W to the interval `[-1, +1]` and uses a unit-radius relation internally:

`r(w) = sqrt(1 - w²)`

The scene scales that normalized radius for composition. At the two limiting W positions, the 3D cross-section contracts to a point. The ENTER VOLUME action moves the camera into the current visible cross-section when its radius is non-zero; the shader integrates light through the 3D volume along view rays.

## Black-hole scene

The black-hole scene traces one backward light ray for each output pixel through Kerr spacetime. Camera directions are converted into conserved photon energy, axial angular momentum and Carter constant using a local ZAMO tetrad. The ray is integrated through the separated Boyer–Lindquist radial and polar potentials with the Mino parameter. The default spin is `a* = 0.94`; the horizon and prograde ISCO are spin-dependent. The observer sees frame dragging and lensed disk emission, and the integrator keeps tracing through equatorial crossings inside the central disk cavity so higher-order disk images can form.

The disk emission is coupled to a reduced 2D incompressible resistive-MHD disk-patch simulation with periodic boundaries and smooth imposed shear. It numerically evolves vorticity and magnetic vector potential, derives local divergence-free velocity and magnetic fields, and transports density and temperature with diffusion and cooling. The GPU shader samples the evolving 64 × 64 field state (density, temperature, magnetic magnitude and electric current) at the Kerr geodesic's emission point. A semi-analytic spectral emissivity, optical-depth approximation and relativistic redshift then map that local state to observed colour and intensity.

This plasma solver is a Newtonian local-patch approximation. It is not evolved in the Kerr metric and is not a global 3D GRMHD torus simulation. It omits relativistic compressible dynamics, radiation feedback, polarized radiative transfer, Faraday rotation/conversion and self-consistent electron thermodynamics. The Kerr geodesic calculation and the MHD patch are coupled for image formation, but they are not a fully self-consistent relativistic radiation-MHD evolution. The ray tracer follows a finite set of higher-order disk images, bounded by its integration and crossing budgets. It is not the proprietary DNGR pipeline used for *Interstellar*.

## Rendering

The 4D hypersphere uses a multi-sample volumetric integration with procedural domain-warped density, emissive filaments and an atmospheric rim. The light shafts and nebula are procedural approximations. The maximum Kerr render preset requests up to 3840 × 2160 internal pixels, subject to WebGL device limits. This is an internal rendering target; the final display is limited by the user's monitor resolution. Browser, driver and GPU behavior must be tested separately.

## Presentation guidance

For a clean exterior composition:

1. Enter the 4D scene and allow the entrance move to finish.
2. Set W to `0.00`.
3. Set T to `0.00` and pause playback.
4. Use CENTER VIEW.
5. Enable MAXIMUM 4K · KERR and fullscreen.

Use ENTER VOLUME or the `V` key to move inside the current 3D cross-section. Use CENTER VIEW or `C` to return to the exterior composition.
