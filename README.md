# N-Body Gravity Simulator & Computational Physics Laboratory

An interactive computational physics sandbox and numerical laboratory for simulating gravitational N-body systems. 

Unlike pre-rendered orbital animations, every trajectory in this simulator is generated in real time from the numerical integration of the gravitational equations of motion. The implementation intentionally avoids external physics engines, math libraries, or rendering frameworks—everything from the $O(N^2)$ force solver to the Canvas 2D visualization is built directly using browser-native technologies in vanilla JavaScript.

## Why it belongs in Simulations & Visualizers

This project is not a simple planet animation; it is a real-time computational physics laboratory. It exposes the underlying numerical behavior of the simulation rather than hiding it. Users can compare integration methods (Euler, Symplectic Euler, Velocity Verlet, RK4), measure energy drift over time, inspect momentum conservation, study timestep sensitivity, reproduce experiments with deterministic random seeds, and benchmark the computational scaling of the N-body solver.

This transforms the project from a visual novelty into a robust educational tool for understanding computational complexity, differential equation solvers, and chaotic gravitational dynamics.

## 1. Project Overview
This laboratory allows users to create custom celestial configurations and observe their evolution under classical Newtonian gravity. It features real-time performance profiling, automated scientific validation suites, and graphical analysis of energy conservation.

## 2. Motivation
The N-body problem is computationally challenging because it requires evaluating $N(N-1)/2$ pairwise interactions at every timestep, and notoriously lacks a general closed-form analytical solution for $N \ge 3$. This necessitates numerical integration. The motivation of this project is to transparently demonstrate *how* these numerical methods approximate reality, where they fail (energy drift, numerical instability), and how computational scale affects simulation fidelity.

## 3. Features
- **Real-Time Physics Engine:** $O(N^2)$ direct solver with Newtonian gravity and configurable softening.
- **Multiple Integrators:** Explicit Euler, Symplectic Euler, Velocity Verlet, and Runge-Kutta 4 (RK4).
- **Collision Models:** Configurable merge (momentum-conserving) or bounce (elastic) systems.
- **Diagnostics Laboratory:** Real-time analysis of Kinetic Energy, Potential Energy, Total Energy, and Momentum.
- **Experimental Suites:** Automated tests for two-body orbits, momentum conservation, and chaos (sensitive dependence on initial conditions).
- **Performance Benchmarking:** Real-time pair calculation and step-time scaling analysis.
- **Zero Dependencies:** Pure HTML5/CSS3/Vanilla JS.

## 4. Physics Model
The core of the simulation is Newton's law of universal gravitation. The acceleration $\vec{a}_i$ on body $i$ from all other bodies $j$ is calculated as:

$$ \vec{a}_i = \sum_{j \neq i} \frac{G \cdot m_j \cdot (\vec{r}_j - \vec{r}_i)}{(|\vec{r}_j - \vec{r}_i|^2 + \epsilon^2)^{3/2}} $$

Where:
- $G$ is the gravitational constant.
- $m_j$ is the mass of body $j$.
- $\vec{r}$ represents position vectors.
- $\epsilon$ is the gravitational softening parameter, preventing catastrophic infinite accelerations (and numerical `NaN`/`Infinity` explosions) when bodies approach zero distance during close encounters before collision resolution.

*Note: The simulator uses normalized simulation units, not real astronomical units, unless specifically noted in a preset.*

## 5. Numerical Integration
Because the N-body system has no closed-form solution, the differential equations must be solved numerically. The simulator exposes four methods:

- **Explicit Euler:** The simplest method. It uses the current velocity to update position. It is computationally cheap but suffers from severe energy drift (usually adding energy to the system), leading to unstable orbits over long periods.
- **Symplectic Euler:** A slight modification that uses the *new* velocity to update position. It is a symplectic integrator, meaning it preserves phase-space volume. While local error is similar to Explicit Euler, its long-term energy behavior is bounded, making it vastly superior for conservative orbital mechanics.
- **Velocity Verlet:** A standard in molecular dynamics and astrophysics. It offers excellent long-term energy conservation and time-reversibility, providing highly stable orbits with minimal drift.
- **Runge-Kutta 4 (RK4):** A 4th-order method that takes four intermediate steps per full timestep. It has extremely high local accuracy but requires four force evaluations per step (making it 4x slower). Interestingly, because it is not symplectic, it can still exhibit gradual long-term energy drift in conservative systems despite its high precision.

## 6. Collision Model
The simulation handles close encounters that surpass the sum of the bodies' radii.
- **Merge Mode:** The bodies combine. Total mass is conserved. The new velocity is calculated strictly using conservation of linear momentum: $\vec{v}_{new} = (m_1\vec{v}_1 + m_2\vec{v}_2) / (m_1 + m_2)$. Radius is approximated by summing spherical volumes.
- **Bounce Mode:** Elastic collision handling with a user-configurable restitution coefficient, applying equal and opposite impulses along the collision normal.

## 7. Energy and Momentum Diagnostics
The system continuously tracks:
- **Kinetic Energy (KE):** $\sum \frac{1}{2} m_i |\vec{v}_i|^2$
- **Potential Energy (PE):** $\sum - \frac{G m_i m_j}{r_{ij}}$
- **Center of Mass (COM):** The mass-weighted average position of the system.

These are displayed in real-time in the `ANALYZE` tab, along with an Energy vs Time graph that allows users to instantly visualize energy drift and numerical instability.

## 8. Scientific Validation
The `VALIDATE` tab contains automated test suites that run headless (or accelerated) to prove simulation integrity:
- **Stable Orbit:** Verifies two-body Keplerian stability over thousands of steps.
- **Momentum Conservation:** Verifies that isolated systems do not gain or lose linear momentum.
- **Timestep Sensitivity:** Demonstrates how shrinking $\Delta t$ reduces energy error logarithmically.

## 9. Performance Complexity
The simulator uses a direct, naive $N$-body solver. The computational complexity is exactly **$O(N^2)$**.
To optimize this within the $O(N^2)$ class, the engine exploits Newton's Third Law ($F_{ij} = -F_{ji}$), calculating the force pair only once and applying the respective accelerations to both bodies. This reduces the force evaluations to $N(N-1)/2$. The `BENCHMARK` tab allows users to empirically observe this quadratic scaling.

## 10. Architecture
- **PhysicsEngine:** Pure mathematical core handling forces, integration, and collisions. Zero DOM awareness.
- **Renderer:** HTML5 Canvas 2D pipeline decoupled from physics timing.
- **ExperimentManager/Validator:** Logic for headless simulation cloning and testing.
- **UIController:** Manages the Neo-Brutalist dashboard, tabs, and user input.

## 11. Zero Dependency Philosophy
This project relies on zero external dependencies (no npm, no React, no Three.js, no Chart.js, no external physics libraries). Every graphical element, mathematical solver, and UI component is built from standard web APIs. 

## 12. Limitations
- **O(N²) Scaling:** Performance degrades rapidly past ~1000 bodies. An $O(N \log N)$ Barnes-Hut quadtree is required for galactic-scale simulations.
- **2D Only:** The simulation operates strictly on a 2D plane.
- **Classical Mechanics:** No relativistic post-Newtonian corrections are applied.
- **Rigid Spheres:** Collisions do not account for tidal forces or Roche limit disintegration.

## 13. Reproducibility
Scientific modeling requires reproducibility. The simulator allows users to seed the random number generator, ensuring that chaotic systems or random galaxy generations can be perfectly reproduced. Configurations can also be exported and imported as human-readable JSON.

## 14. How to Run
1. Clone or download this repository.
2. Open `index.html` in any modern web browser.
3. No build steps, no local server, and no installation required.

## 15. Keyboard Controls
- `SPACE`: Play / Pause
- `R`: Reset simulation to initial state
- `C`: Clear all bodies
- `N`: Enter Add-Body mode
- `F`: Fit camera to all bodies
- `DEL`: Delete selected body
- `T/V/A/G`: Toggle Trails / Velocity Vectors / Accel Vectors / Grid
- `ESC`: Deselect / Cancel

## 16. Future Improvements
- **Barnes-Hut Tree:** Implementing an $O(N \log N)$ spatial partitioning algorithm to support 10,000+ bodies.
- **Web Workers:** Moving the physics step calculation off the main UI thread to prevent browser lockup during intense calculations.
- **WebGL/WebGPU Renderer:** Utilizing the GPU for massive instanced rendering of bodies and trails.
- **Adaptive Timestep:** Automatically shrinking $dt$ during close encounters to prevent catastrophic error spikes.
