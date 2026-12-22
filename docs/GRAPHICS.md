# Graphics and numerical methods

## Kerr black-hole environment

The black-hole environment uses a GLSL 3.0 full-screen fragment shader. Every output fragment constructs a camera ray and derives its conserved Kerr photon quantities from a local zero-angular-momentum-observer (ZAMO) tetrad. The ray is then integrated in Boyer–Lindquist coordinates using the separable Carter equations, with mass normalized to `M = 1` and photon energy normalized to one.

The conserved screen-ray quantities are the axial impact parameter `λ = Lz/E` and Carter parameter `η = Q/E²`. The radial and polar potentials are:

\[
R(r) = [r^2+a^2-a\lambda]^2
-\Delta[(\lambda-a)^2+\eta],
\quad \Delta=r^2-2r+a^2
\]

\[
\Theta(\theta)=\eta+a^2\cos^2\theta-\lambda^2\cot^2\theta.
\]

The integrator advances the second-order Mino-parameter system derived from `(dr/dγ)² = R` and `(dθ/dγ)² = Θ` using fourth-order Runge–Kutta. The azimuthal coordinate is integrated alongside the radial and polar states. The observer frame includes Kerr lapse, frame dragging, and the local azimuthal basis. The default spin is `a* = 0.94`, with the supported shader range bounded below extremality at 0.998.

The outer horizon is `r+ = 1 + sqrt(1-a²)`. The prograde ISCO is computed from the standard Kerr circular-orbit expression and changes with spin; the disk inner edge therefore moves inward relative to the Schwarzschild value as prograde spin increases. The disk orbital angular velocity is `Ω = 1/(r^(3/2)+a)`. Emitted disk intensity is shifted using the circular emitter's four-velocity and `g = 1/[uᵗ(1-Ωλ)]`, with an approximate bolometric `g⁴` scaling.

The live Kerr panel exposes dimensionless spin `a*`, observer inclination, observer distance, disk radiance, and higher-order lensed-image gain. The horizon and prograde ISCO readouts are recalculated from the selected spin. FACE-ON, CINEMATIC and EDGE-ON presets reposition the observer; free drag and direct distance control remain available. The disk-radiance multiplier is an artistic exposure control applied to the local disk emission, not an extra physical parameter or a change to the geodesic equations. A separate higher-order image gain weights disk intersections after repeated equatorial crossings to help reveal near-critical lensed structure; it changes display weighting only, not the photon trajectories. A narrow, time-varying inner-rim emissivity term increases visible structure near the ISCO; it remains attached to the ray-traced disk intersection rather than adding a screen-space ring.

Kerr output uses a restrained bloom pass so the disk's high-energy structures remain distinguishable from the dark capture region. The scene's background and star field are independently visible when rays escape to infinity; bloom is not intended to fabricate a photon ring.

## Higher-order disk images

The ray tracer detects every equatorial-plane crossing along the backward null geodesic. Crossings inside the central disk cavity do not terminate the ray; tracing continues until the ray intersects the emitting disk, reaches the outer horizon, escapes to the background sky, or exhausts its finite integration budget. This makes direct and higher-order lensed disk images possible from the actual Kerr trajectory, rather than painting a synthetic circular photon ring.

The shader currently caps the integration at 8,192 Mino steps in cinematic mode, 4,096 in balanced mode, and 24 equatorial crossings. It can therefore resolve a finite set of near-critical image paths; it does not claim to render an infinite hierarchy of subrings. Rays that remain trapped after exhausting the budget are left dark instead of receiving an artificial halo.

## Magnetized accretion-flow emission

The disk couples the Kerr ray tracer to a separate reduced 2D incompressible resistive-MHD disk-patch simulation with periodic boundaries and smooth imposed shear. On a periodic local patch it evolves vorticity and magnetic vector potential, solves the Poisson equation for the streamfunction, and derives divergence-free in-plane velocity and magnetic fields. The evolution includes advection, the Lorentz-force curl term, viscosity, resistivity, magnetic induction, and a weak forcing term. Density is advected as a passive scalar with diffusion; electron temperature is advected, diffused and relaxed toward a radial equilibrium profile. The simulation is advanced on the CPU at a bounded 64 × 64 grid and uploaded as an RGBA8 texture containing density, temperature, magnetic magnitude and current.

The Kerr shader samples that evolving local plasma state at the geodesic disk-emission point. Analytic global radial profiles, circular Kerr emitter kinematics, gravitational/Doppler shifts, a thermal-synchrotron-inspired spectral emissivity and a finite optical-depth approximation provide the relativistic appearance. The MHD simulation is Newtonian and two-dimensional in a local patch; it is not evolved in the Kerr metric and does not include relativistic compressible dynamics, a global torus, radiation feedback, polarized transfer, Faraday rotation/conversion or self-consistent electron thermodynamics. It is therefore a useful reduced magnetofluid model coupled to Kerr ray tracing, not a full 3D GRMHD synthetic image pipeline.

## Four-dimensional environment

The tesseract is defined in four coordinates and rotated across all six coordinate planes: XY, XZ, XW, YZ, YW, and ZW. Each plane has an independent user-controlled angular offset, composed with the animated T-dependent rotation before projection into 3D. The projected 1-skeleton contains 16 vertices and 32 edges. An optional 2-face layer displays all 24 square faces, while the fixed-W slice is also shown as a distinct projected 3D cube whose vertices and edges respond to the W slider. An optional four-arrow coordinate guide projects the X, Y, Z and W basis directions into the current 3D view; the W arrow is the current perspective projection of the fourth basis vector. These are geometric construction layers, not extra dimensions rendered literally in three-dimensional space.

A unit 4D hypersphere satisfies:

\[
x^2+y^2+z^2+w^2=1
\]

At a fixed W-coordinate, the visible 3D cross-section of the unit hypersphere has radius:

\[
r(w)=\sqrt{1-w^2}.
\]

The W-slice cube and hypersphere are complementary views: the cube exposes the projected topology at the selected coordinate, while the shader-rendered hypersphere shows the smooth volumetric field. Vertices, edges, 2-faces and the W-slice cage can be toggled independently. Presets provide pure, dual-plane and multi-plane rotation starting points. T is a separate parameter controlling the selected temporal geometric state. The displayed corridor, projection, and cross-section are visualization methods; they do not make a fourth spatial direction directly visible to a physical display.

## Performance policy

- Keep the internal render target bounded by the active GPU's texture, renderbuffer and viewport limits.
- Tune Mino-step budgets and shader arithmetic against measured frame time.
- Expect near-critical Kerr rays to be substantially more expensive than direct disk or sky rays.
- Use BALANCED mode on lower-memory GPUs; 4K cinematic mode is a high-cost render target.
- Avoid unbounded per-frame allocations and dispose renderer resources, geometry, materials, controls, observers and event listeners.
- Do not promise a fixed FPS, VRAM budget or visual parity until measured on defined hardware.

## Verification policy

The validation pipeline runs `glslangValidator` on extracted named and inline GLSL shader pairs, then performs TypeScript checking, unit tests and a Vite production build. Tests cover Kerr horizon and ISCO limits, local tetrad-to-Carter constant conversion, separated radial/polar potential consistency, finite RK4 integration, repeated equatorial disk crossings and plasma-model code paths.

Shader syntax checks do not replace runtime compilation on every browser/WebGL driver, visual review, context-loss testing or GPU performance/thermal measurement.

## Interactive controls and presets

Both environments expose scientific readouts and on-demand model notes. Visualization presets can be saved to and restored from browser-local storage on the current device; the stored version is validated before it is applied. This data is local to the browser and is not synchronized between devices.

The Kerr panel exposes spin, viewing inclination, disk radiance, and camera presets. The 4D panel exposes six plane-rotation offsets and separate visibility switches for vertices, edges, 2-faces, and the projected W-slice cube. These controls change the visualization state; they do not add new physical terms to the Kerr metric or change the topology of the mathematical tesseract.
