# Graphics and numerical methods

## Black-hole environment

The black-hole environment uses Three.js `WebGLRenderer` and a GLSL 3.0 full-screen fragment shader. Each output fragment constructs its own camera ray and traces it backward through the Schwarzschild spacetime. The ray is evolved in its orbital plane using the dimensionless inverse radius `U = M/r` and the null-geodesic equation:

`d²U/dφ² + U = 3U²`

A fourth-order Runge-Kutta integrator advances the orbit. A ray is classified by its path: it is captured at the event horizon, intersects the equatorial accretion disk, or escapes to the background sky. The adaptive integrator uses up to 4,096 steps in cinematic mode and 1,536 in balanced mode, reducing the angular step near the unstable photon orbit and terminating rays early when they hit the disk or escape. Pixels whose footprint overlaps the critical shadow boundary receive four additional subpixel geodesic samples. It resolves the principal lensed image and near-critical photon-ring structure; it does not calculate an infinite sequence of subrings.

The non-spinning Schwarzschild radii are kept distinct:

- Event horizon: `r = 2M`.
- Photon sphere: `r = 3M`.
- Innermost stable circular orbit (ISCO) and inner thin-disk edge: `r = 6M`.
- Critical impact parameter / apparent shadow radius: `b = 3√3 M` (approximately `5.196M`).

The disk uses a normalized thin-disk temperature profile, a blackbody-inspired colour ramp, circular-orbit Doppler beaming, and Schwarzschild gravitational redshift. The combined energy shift modulates the disk spectrum and approximate bolometric intensity as `g⁴`. A procedural texture adds turbulent streams and time variation; it is not a magnetohydrodynamic plasma simulation.

The camera shader computes one primary ray for every output fragment (screen pixel). `fwidth`-based pixel-footprint filtering handles ordinary boundaries. In cinematic mode, pixels whose footprint overlaps the critical shadow edge are refined with four additional subpixel geodesic rays. Cinematic mode allows up to 4,096 adaptive integration steps; balanced mode uses up to 1,536. A synthetic circular ring overlay is intentionally omitted: the photon-ring structure must emerge from near-critical geodesics and the lensed disk image.

This is a Schwarzschild thin-disk visualization, not a Kerr renderer. It does not yet include frame dragging, spin-dependent ISCO shifts, GRMHD plasma dynamics, polarized radiative transfer, or the full set of higher-order photon subrings. It is not a reproduction of the film's DNGR renderer.

## Four-dimensional environment

The tesseract is defined in four coordinates and rotated across all six coordinate planes: XY, XZ, XW, YZ, YW, and ZW. The transformed points are projected into 3D.

A unit 4D hypersphere satisfies:

`x² + y² + z² + w² = 1`

At a fixed W-coordinate, the visible 3D cross-section has radius:

`r(w) = sqrt(1 - w²)`

T is a separate parameter controlling the selected geometric state. The displayed corridor, projection, and cross-section are visualization methods; they do not make a fourth spatial direction directly visible to a physical display.

## Performance policy

- Keep ray-tracing resolution bounded and profile on real hardware.
- Tune integration steps and shader arithmetic against measured frame time.
- Use buffered or instanced geometry for repeated structures.
- Avoid unbounded per-frame allocations.
- Dispose renderer resources, geometry, materials, controls, observers, and event listeners.
- Do not promise a fixed FPS or VRAM budget until measured on defined hardware.

## Verification policy

The repository's validation pipeline runs `glslangValidator` on extracted named and inline GLSL shader pairs, then performs TypeScript checking, unit tests, and a Vite production build.

The GLSL validator checks shader syntax in its own compiler environment. It does not replace runtime compilation in the target browser, WebGL driver compatibility testing, visual review, context-loss testing, or performance/thermal measurement.
