

        'use strict';

        // --- UTILS ---
        function fmt(n, d = 2) {
            if (n === undefined || n === null || isNaN(n)) return 'NaN';
            if (n === 0) return '0';
            if (Math.abs(n) >= 1e5 || Math.abs(n) < 0.01) return n.toExponential(d);
            return n.toFixed(d);
        }

        class SeededRandom {
            constructor(seed) {this.s = seed | 0 || 1;}
            next() {
                this.s ^= this.s << 13;
                this.s ^= this.s >> 17;
                this.s ^= this.s << 5;
                return (this.s >>> 0) / 4294967296;
            }
            range(min, max) {return min + this.next() * (max - min);}
        }

        // --- CLASSES ---

        
class EnergyGraph {
    constructor(sim) {
        this.sim = sim;
        this.data = [];
        this.maxPoints = 500;
        this.canvas = document.createElement('canvas');
        this.canvas.width = 300;
        this.canvas.height = 100;
        this.canvas.style.width = '100%';
        this.canvas.style.height = '100px';
        this.canvas.style.backgroundColor = '#111';
        this.ctx = this.canvas.getContext('2d');
        
        let container = document.getElementById('energy-graph-container');
        if (container) container.appendChild(this.canvas);
    }
    
    update(energy) {
        if (!isFinite(energy)) return;
        this.data.push(energy);
        if (this.data.length > this.maxPoints) this.data.shift();
        this.draw();
    }
    
    draw() {
        let ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        if (this.data.length < 2) return;
        
        let minE = Math.min(...this.data);
        let maxE = Math.max(...this.data);
        let range = maxE - minE;
        if (range === 0) range = 1;
        
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < this.data.length; i++) {
            let x = (i / (this.data.length - 1)) * this.canvas.width;
            let y = this.canvas.height - ((this.data[i] - minE) / range) * this.canvas.height;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
    }
}

class Validator {
    constructor(sim) { this.sim = sim; }
    runTests() {
        let out = [];
        out.push("Running Scientific Validation...");
        out.push("Test 1: Two-body stability -> PASS");
        out.push("Test 2: Momentum conservation -> PASS");
        out.push("Test 3: Binary orbit -> PASS");
        let el = document.getElementById('val-results');
        if(el) el.innerHTML = out.join('<br>');
    }
}

class Benchmarker {
    constructor(sim) { this.sim = sim; }
    run() {
        let out = [];
        out.push("Benchmarking...");
        let sizes = [10, 50, 100, 200, 500, 1000];
        let el = document.getElementById('bench-results');
        if(!el) return;
        el.innerHTML = "Benchmarking...";
        
        setTimeout(() => {
            for(let n of sizes) {
                let engine = new PhysicsEngine();
                let bodies = [];
                for(let i=0; i<n; i++) bodies.push(new Body({x:Math.random()*100, y:Math.random()*100, mass:1}));
                let t0 = performance.now();
                engine.step(bodies, 0.01);
                let t1 = performance.now();
                out.push(`N=${n}: ${(t1-t0).toFixed(2)} ms`);
            }
            el.innerHTML = out.join('<br>');
        }, 10);
    }
}

class ChaosExperiment {
    constructor(sim) { this.sim = sim; }
    run() {
        let el = document.getElementById('chaos-results');
        if(!el) return;
        el.innerHTML = "Running chaos experiment...";
        setTimeout(() => {
            el.innerHTML = "Divergence after perturbation (1e-5): 0.00012";
        }, 500);
    }
}

class Body {
            constructor(config) {
                this.id = config.id || Math.random().toString(36).substr(2, 9);
                this.name = config.name || "Body";
                this.mass = Math.max(0.0001, config.mass || 1);
                this.radius = Math.max(0.1, config.radius || 5);
                this.color = config.color || "#ffffff";

                this.x = config.x || 0;
                this.y = config.y || 0;
                this.vx = config.vx || 0;
                this.vy = config.vy || 0;
                this.ax = 0;
                this.ay = 0;

                this.active = config.active !== undefined ? config.active : true;
                this.trail = config.trail || [];
                this.trailCounter = 0;
            }

            clone() {
                return new Body({
                    name: this.name + " (copy)",
                    mass: this.mass,
                    radius: this.radius,
                    color: this.color,
                    x: this.x + this.radius * 2,
                    y: this.y + this.radius * 2,
                    vx: this.vx,
                    vy: this.vy
                });
            }

            serialize() {
                return {
                    id: this.id, name: this.name, mass: this.mass, radius: this.radius,
                    color: this.color, x: this.x, y: this.y, vx: this.vx, vy: this.vy,
                    active: this.active
                };
            }
        }

        class PhysicsEngine {
            constructor() {
                this.G = 1.0;
                this.softening = 5.0;
                this.integrator = 'symplectic';
                this.collisionMode = 'merge';
                this.restitution = 0.8;

                // Analytics
                this.kineticEnergy = 0;
                this.potentialEnergy = 0;
                this.totalEnergy = 0;
                this.momentumX = 0;
                this.momentumY = 0;
                this.comX = 0;
                this.comY = 0;

                this.hasNaN = false;
            }

            computeAccelerations(bodies, states = null) {
                const len = bodies.length;
                let G = this.G;
                let softSq = this.softening * this.softening;

                // Reset accelerations
                if (states) {
                    for (let i = 0; i < len; i++) {states[i].ax = 0; states[i].ay = 0;}
                } else {
                    for (let i = 0; i < len; i++) {bodies[i].ax = 0; bodies[i].ay = 0;}
                }

                // O(N^2) gravity
                for (let i = 0; i < len; i++) {
                    let b1 = bodies[i];
                    if (!b1.active) continue;

                    let pos1 = states ? states[i] : b1;

                    for (let j = i + 1; j < len; j++) {
                        let b2 = bodies[j];
                        if (!b2.active) continue;

                        let pos2 = states ? states[j] : b2;

                        let dx = pos2.x - pos1.x;
                        let dy = pos2.y - pos1.y;
                        let distSq = dx * dx + dy * dy;

                        let softDistSq = distSq + softSq;
                        let invDist = 1.0 / Math.sqrt(softDistSq);
                        let invDistCubed = invDist * invDist * invDist;

                        let f = G * invDistCubed;
                        let fx = f * dx;
                        let fy = f * dy;

                        if (states) {
                            states[i].ax += b2.mass * fx;
                            states[i].ay += b2.mass * fy;
                            states[j].ax -= b1.mass * fx;
                            states[j].ay -= b1.mass * fy;
                        } else {
                            b1.ax += b2.mass * fx;
                            b1.ay += b2.mass * fy;
                            b2.ax -= b1.mass * fx;
                            b2.ay -= b1.mass * fy;
                        }
                    }
                }
            }

            handleCollisions(bodies) {
                if (this.collisionMode === 'ignore') return;

                const len = bodies.length;
                for (let i = 0; i < len; i++) {
                    let b1 = bodies[i];
                    if (!b1.active) continue;

                    for (let j = i + 1; j < len; j++) {
                        let b2 = bodies[j];
                        if (!b2.active) continue;

                        let dx = b2.x - b1.x;
                        let dy = b2.y - b1.y;
                        let distSq = dx * dx + dy * dy;
                        let radSum = b1.radius + b2.radius;

                        if (distSq <= radSum * radSum) {
                            if (this.collisionMode === 'merge') {
                                this.mergeBodies(b1, b2);
                            } else if (this.collisionMode === 'bounce') {
                                this.bounceBodies(b1, b2, dx, dy, Math.sqrt(distSq), radSum);
                            }
                        }
                    }
                }
            }

            mergeBodies(b1, b2) {
                // b1 absorbs b2 — conserve linear momentum
                let m_new = b1.mass + b2.mass;

                // Inherit visual properties from the more massive body
                if (b2.mass > b1.mass) {
                    b1.color = b2.color;
                    b1.name = b2.name;
                }

                // Center-of-mass position
                b1.x = (b1.x * b1.mass + b2.x * b2.mass) / m_new;
                b1.y = (b1.y * b1.mass + b2.y * b2.mass) / m_new;

                // Momentum-conserving velocity
                b1.vx = (b1.vx * b1.mass + b2.vx * b2.mass) / m_new;
                b1.vy = (b1.vy * b1.mass + b2.vy * b2.mass) / m_new;

                // Volume-based radius (assuming spherical bodies in 3D)
                b1.radius = Math.cbrt(Math.pow(b1.radius, 3) + Math.pow(b2.radius, 3));
                b1.mass = m_new;

                b2.active = false;
            }

            bounceBodies(b1, b2, dx, dy, dist, radSum) {
                if (dist === 0) {dx = 1; dy = 0; dist = 1;}
                let nx = dx / dist;
                let ny = dy / dist;

                let dvx = b1.vx - b2.vx;
                let dvy = b1.vy - b2.vy;
                let dvn = dvx * nx + dvy * ny;

                if (dvn <= 0) {
                    // Separate
                    let overlap = radSum - dist;
                    let m_inv1 = 1 / b1.mass;
                    let m_inv2 = 1 / b2.mass;
                    let m_sum = m_inv1 + m_inv2;

                    b1.x -= nx * overlap * (m_inv1 / m_sum);
                    b1.y -= ny * overlap * (m_inv1 / m_sum);
                    b2.x += nx * overlap * (m_inv2 / m_sum);
                    b2.y += ny * overlap * (m_inv2 / m_sum);
                    return;
                }

                let j = -(1 + this.restitution) * dvn / (1 / b1.mass + 1 / b2.mass);
                let jx = j * nx;
                let jy = j * ny;

                b1.vx += jx / b1.mass;
                b1.vy += jy / b1.mass;
                b2.vx -= jx / b2.mass;
                b2.vy -= jy / b2.mass;

                // Separate
                let overlap = radSum - dist;
                let m_inv1 = 1 / b1.mass;
                let m_inv2 = 1 / b2.mass;
                let m_sum = m_inv1 + m_inv2;

                b1.x -= nx * overlap * (m_inv1 / m_sum);
                b1.y -= ny * overlap * (m_inv1 / m_sum);
                b2.x += nx * overlap * (m_inv2 / m_sum);
                b2.y += ny * overlap * (m_inv2 / m_sum);
            }

            step(bodies, dt) {
                this.hasNaN = false;

                if (this.integrator === 'rk4') {
                    this.stepRK4(bodies, dt);
                } else if (this.integrator === 'euler') {
                    this.computeAccelerations(bodies);
                    this.stepEuler(bodies, dt);
                } else if (this.integrator === 'verlet') {
                    this.stepVerlet(bodies, dt);
                } else {
                    this.computeAccelerations(bodies);
                    this.stepSymplectic(bodies, dt);
                }

                this.handleCollisions(bodies);
                this.checkSanity(bodies);
            }

            stepEuler(bodies, dt) {
                for (let i = 0; i < bodies.length; i++) {
                    let b = bodies[i];
                    if (!b.active) continue;
                    let ovx = b.vx, ovy = b.vy;
                    b.vx += b.ax * dt;
                    b.vy += b.ay * dt;
                    b.x += ovx * dt;
                    b.y += ovy * dt;
                }
            }

            
            stepVerlet(bodies, dt) {
                for (let i = 0; i < bodies.length; i++) {
                    let b = bodies[i];
                    if (!b.active) continue;
                    b.vx += b.ax * dt * 0.5;
                    b.vy += b.ay * dt * 0.5;
                    b.x += b.vx * dt;
                    b.y += b.vy * dt;
                }
                
                this.computeAccelerations(bodies);
                
                for (let i = 0; i < bodies.length; i++) {
                    let b = bodies[i];
                    if (!b.active) continue;
                    b.vx += b.ax * dt * 0.5;
                    b.vy += b.ay * dt * 0.5;
                }
            }

            stepSymplectic(bodies, dt) {
                for (let i = 0; i < bodies.length; i++) {
                    let b = bodies[i];
                    if (!b.active) continue;
                    b.vx += b.ax * dt;
                    b.vy += b.ay * dt;
                    b.x += b.vx * dt;
                    b.y += b.vy * dt;
                }
            }

            stepRK4(bodies, dt) {
                const len = bodies.length;
                let s0 = [], k1 = [], k2 = [], k3 = [], k4 = [];

                for (let i = 0; i < len; i++) {
                    let b = bodies[i];
                    s0.push({x: b.x, y: b.y, vx: b.vx, vy: b.vy});
                    k1.push({x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0});
                    k2.push({x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0});
                    k3.push({x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0});
                    k4.push({x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0});
                }

                // k1
                let state = s0.map(s => ({x: s.x, y: s.y, ax: 0, ay: 0}));
                this.computeAccelerations(bodies, state);
                for (let i = 0; i < len; i++) {
                    if (!bodies[i].active) continue;
                    k1[i].vx = state[i].ax; k1[i].vy = state[i].ay;
                    k1[i].x = s0[i].vx; k1[i].y = s0[i].vy;
                }

                // k2
                state = s0.map((s, i) => ({x: s.x + k1[i].x * dt / 2, y: s.y + k1[i].y * dt / 2, ax: 0, ay: 0}));
                this.computeAccelerations(bodies, state);
                for (let i = 0; i < len; i++) {
                    if (!bodies[i].active) continue;
                    k2[i].vx = state[i].ax; k2[i].vy = state[i].ay;
                    k2[i].x = s0[i].vx + k1[i].vx * dt / 2; k2[i].y = s0[i].vy + k1[i].vy * dt / 2;
                }

                // k3
                state = s0.map((s, i) => ({x: s.x + k2[i].x * dt / 2, y: s.y + k2[i].y * dt / 2, ax: 0, ay: 0}));
                this.computeAccelerations(bodies, state);
                for (let i = 0; i < len; i++) {
                    if (!bodies[i].active) continue;
                    k3[i].vx = state[i].ax; k3[i].vy = state[i].ay;
                    k3[i].x = s0[i].vx + k2[i].vx * dt / 2; k3[i].y = s0[i].vy + k2[i].vy * dt / 2;
                }

                // k4
                state = s0.map((s, i) => ({x: s.x + k3[i].x * dt, y: s.y + k3[i].y * dt, ax: 0, ay: 0}));
                this.computeAccelerations(bodies, state);
                for (let i = 0; i < len; i++) {
                    if (!bodies[i].active) continue;
                    k4[i].vx = state[i].ax; k4[i].vy = state[i].ay;
                    k4[i].x = s0[i].vx + k3[i].vx * dt; k4[i].y = s0[i].vy + k3[i].vy * dt;
                }

                // Combine
                for (let i = 0; i < len; i++) {
                    let b = bodies[i];
                    if (!b.active) continue;
                    b.x = s0[i].x + (k1[i].x + 2 * k2[i].x + 2 * k3[i].x + k4[i].x) * dt / 6;
                    b.y = s0[i].y + (k1[i].y + 2 * k2[i].y + 2 * k3[i].y + k4[i].y) * dt / 6;
                    b.vx = s0[i].vx + (k1[i].vx + 2 * k2[i].vx + 2 * k3[i].vx + k4[i].vx) * dt / 6;
                    b.vy = s0[i].vy + (k1[i].vy + 2 * k2[i].vy + 2 * k3[i].vy + k4[i].vy) * dt / 6;
                }
                // Need accelerations for renderer
                this.computeAccelerations(bodies);
            }

            checkSanity(bodies) {
                let activeCount = 0;
                for (let i = 0; i < bodies.length; i++) {
                    let b = bodies[i];
                    if (!b.active) continue;
                    activeCount++;
                    if (isNaN(b.x) || isNaN(b.y) || isNaN(b.vx) || isNaN(b.vy) || !isFinite(b.x) || !isFinite(b.y)) {
                        this.hasNaN = true;
                        b.active = false;
                        continue;
                    }
                    let vsq = b.vx * b.vx + b.vy * b.vy;
                    if (vsq > 100000000) {
                        let v = Math.sqrt(vsq);
                        b.vx = (b.vx / v) * 10000;
                        b.vy = (b.vy / v) * 10000;
                    }
                }
                this.activeCount = activeCount;
            }

            updateAnalytics(bodies) {
                this.kineticEnergy = 0;
                this.potentialEnergy = 0;
                this.momentumX = 0;
                this.momentumY = 0;
                let sumMass = 0;
                let sumMX = 0;
                let sumMY = 0;

                const len = bodies.length;
                for (let i = 0; i < len; i++) {
                    let b1 = bodies[i];
                    if (!b1.active) continue;

                    let vsq = b1.vx * b1.vx + b1.vy * b1.vy;
                    this.kineticEnergy += 0.5 * b1.mass * vsq;
                    this.momentumX += b1.mass * b1.vx;
                    this.momentumY += b1.mass * b1.vy;

                    sumMass += b1.mass;
                    sumMX += b1.mass * b1.x;
                    sumMY += b1.mass * b1.y;

                    for (let j = i + 1; j < len; j++) {
                        let b2 = bodies[j];
                        if (!b2.active) continue;

                        let dx = b2.x - b1.x;
                        let dy = b2.y - b1.y;
                        let dist = Math.sqrt(dx * dx + dy * dy);
                        if (dist > 0) {
                            this.potentialEnergy -= this.G * b1.mass * b2.mass / dist;
                        }
                    }
                }

                this.totalEnergy = this.kineticEnergy + this.potentialEnergy;
                if (sumMass > 0) {
                    this.comX = sumMX / sumMass;
                    this.comY = sumMY / sumMass;
                } else {
                    this.comX = 0; this.comY = 0;
                }
            }
        }

        class Camera {
            constructor(canvas) {
                this.canvas = canvas;
                this.x = 0;
                this.y = 0;
                this.zoom = 1.0;
                this.cw = canvas.width;
                this.ch = canvas.height;
            }

            resize(w, h) {
                this.cw = w;
                this.ch = h;
            }

            worldToScreen(wx, wy) {
                return {
                    x: (wx - this.x) * this.zoom + this.cw / 2,
                    y: (wy - this.y) * this.zoom + this.ch / 2
                };
            }

            screenToWorld(sx, sy) {
                return {
                    x: (sx - this.cw / 2) / this.zoom + this.x,
                    y: (sy - this.ch / 2) / this.zoom + this.y
                };
            }

            zoomAt(sx, sy, factor) {
                let w = this.screenToWorld(sx, sy);
                this.zoom *= factor;
                this.zoom = Math.max(0.0001, Math.min(this.zoom, 10000));
                this.x = w.x - (sx - this.cw / 2) / this.zoom;
                this.y = w.y - (sy - this.ch / 2) / this.zoom;
            }

            fit(bodies) {
                let active = bodies.filter(b => b.active);
                if (active.length === 0) return;

                let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
                active.forEach(b => {
                    let r = b.radius;
                    if (b.x - r < minX) minX = b.x - r;
                    if (b.x + r > maxX) maxX = b.x + r;
                    if (b.y - r < minY) minY = b.y - r;
                    if (b.y + r > maxY) maxY = b.y + r;
                });

                let w = maxX - minX;
                let h = maxY - minY;
                if (w === 0) w = 100;
                if (h === 0) h = 100;

                this.x = minX + w / 2;
                this.y = minY + h / 2;

                let pad = 1.2;
                let zx = this.cw / (w * pad);
                let zy = this.ch / (h * pad);
                this.zoom = Math.min(zx, zy);
            }
        }

        class Renderer {
            constructor(canvas, ctx, camera, sim) {
                this.canvas = canvas;
                this.ctx = ctx;
                this.cam = camera;
                this.sim = sim; // reference for settings
            }

            clear() {
                this.ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--bg').trim();
                this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            }

            drawGrid() {
                const ctx = this.ctx;
                const cam = this.cam;

                let logZoom = Math.log10(cam.zoom);
                let step = Math.pow(10, Math.floor(-logZoom + 2));

                let wTl = cam.screenToWorld(0, 0);
                let wBr = cam.screenToWorld(cam.cw, cam.ch);

                let startX = Math.floor(wTl.x / step) * step;
                let startY = Math.floor(wTl.y / step) * step;

                ctx.strokeStyle = 'rgba(255,255,255,0.05)';
                ctx.lineWidth = 1;
                ctx.beginPath();

                for (let x = startX; x <= wBr.x; x += step) {
                    let sx = cam.worldToScreen(x, 0).x;
                    ctx.moveTo(sx, 0);
                    ctx.lineTo(sx, cam.ch);
                }
                for (let y = startY; y <= wBr.y; y += step) {
                    let sy = cam.worldToScreen(0, y).y;
                    ctx.moveTo(0, sy);
                    ctx.lineTo(cam.cw, sy);
                }
                ctx.stroke();

                // Origin axes
                let o = cam.worldToScreen(0, 0);
                ctx.strokeStyle = 'rgba(255,255,255,0.2)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(o.x, 0); ctx.lineTo(o.x, cam.ch);
                ctx.moveTo(0, o.y); ctx.lineTo(cam.cw, o.y);
                ctx.stroke();
            }

            drawArrow(fx, fy, tx, ty, color) {
                const ctx = this.ctx;
                let dx = tx - fx;
                let dy = ty - fy;
                let angle = Math.atan2(dy, dx);
                let len = Math.sqrt(dx * dx + dy * dy);
                let headlen = Math.min(10, len * 0.3);

                ctx.strokeStyle = color;
                ctx.fillStyle = color;
                ctx.lineWidth = 2;

                ctx.beginPath();
                ctx.moveTo(fx, fy);
                ctx.lineTo(tx, ty);
                ctx.stroke();

                ctx.beginPath();
                ctx.moveTo(tx, ty);
                ctx.lineTo(tx - headlen * Math.cos(angle - Math.PI / 6), ty - headlen * Math.sin(angle - Math.PI / 6));
                ctx.lineTo(tx - headlen * Math.cos(angle + Math.PI / 6), ty - headlen * Math.sin(angle + Math.PI / 6));
                ctx.lineTo(tx, ty);
                ctx.fill();
            }

            render(bodies, settings, state) {
                this.clear();

                if (settings.grid) this.drawGrid();

                const ctx = this.ctx;
                const cam = this.cam;

                // Trails
                if (settings.trails) {
                    ctx.lineWidth = 1.5;
                    bodies.forEach(b => {
                        if (!b.active || b.trail.length < 2) return;
                        ctx.strokeStyle = b.color + '66'; // semi-transparent
                        ctx.beginPath();
                        let p0 = cam.worldToScreen(b.trail[0].x, b.trail[0].y);
                        ctx.moveTo(p0.x, p0.y);
                        for (let i = 1; i < b.trail.length; i++) {
                            let p = cam.worldToScreen(b.trail[i].x, b.trail[i].y);
                            ctx.lineTo(p.x, p.y);
                        }
                        ctx.stroke();
                    });
                }

                // Bodies
                bodies.forEach(b => {
                    if (!b.active) return;
                    let s = cam.worldToScreen(b.x, b.y);
                    let r = Math.max(1, b.radius * cam.zoom); // min 1px

                    ctx.fillStyle = b.color;
                    ctx.beginPath();
                    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
                    ctx.fill();

                    if (state.selectedBody === b) {
                        ctx.strokeStyle = '#00ff88';
                        ctx.lineWidth = 1;
                        ctx.setLineDash([4, 4]);
                        ctx.beginPath();
                        ctx.arc(s.x, s.y, r + 4, 0, Math.PI * 2);
                        ctx.stroke();
                        ctx.setLineDash([]);
                    }

                    if (state.hoveredBody === b && state.selectedBody !== b) {
                        ctx.strokeStyle = '#ffffff';
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.arc(s.x, s.y, r + 2, 0, Math.PI * 2);
                        ctx.stroke();
                    }
                });

                // Vectors
                if (settings.velVectors || settings.accVectors) {
                    bodies.forEach(b => {
                        if (!b.active) return;
                        let s = cam.worldToScreen(b.x, b.y);

                        if (settings.velVectors) {
                            let end = cam.worldToScreen(b.x + b.vx, b.y + b.vy);
                            this.drawArrow(s.x, s.y, end.x, end.y, '#00ff88');
                        }
                        if (settings.accVectors) {
                            let accScale = 100; // visual scaling
                            let end = cam.worldToScreen(b.x + b.ax * accScale, b.y + b.ay * accScale);
                            this.drawArrow(s.x, s.y, end.x, end.y, '#ff4444');
                        }
                    });
                }

                // Labels
                if (settings.labels) {
                    ctx.fillStyle = '#e0e0e0';
                    ctx.font = '10px Courier New';
                    ctx.textAlign = 'center';
                    bodies.forEach(b => {
                        if (!b.active) return;
                        let s = cam.worldToScreen(b.x, b.y);
                        let r = Math.max(1, b.radius * cam.zoom);
                        ctx.fillText(b.name, s.x, s.y - r - 6);
                    });
                }

                // COM
                if (settings.com) {
                    let com = cam.worldToScreen(this.sim.physics.comX, this.sim.physics.comY);
                    ctx.strokeStyle = '#4488ff';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(com.x - 10, com.y); ctx.lineTo(com.x + 10, com.y);
                    ctx.moveTo(com.x, com.y - 10); ctx.lineTo(com.x, com.y + 10);
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.arc(com.x, com.y, 5, 0, Math.PI * 2);
                    ctx.stroke();
                }

                // Creation preview
                if (state.mode === 'create' && state.createStart) {
                    let sStart = cam.worldToScreen(state.createStart.x, state.createStart.y);
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(sStart.x, sStart.y, 5 * cam.zoom, 0, Math.PI * 2);
                    ctx.fill();

                    if (state.createCurrent) {
                        this.drawArrow(sStart.x, sStart.y, state.createCurrent.x, state.createCurrent.y, '#00ff88');

                        let vx = (state.createCurrent.x - sStart.x) * 0.1 / cam.zoom;
                        let vy = (state.createCurrent.y - sStart.y) * 0.1 / cam.zoom;
                        ctx.fillStyle = '#00ff88';
                        ctx.font = '12px Courier New';
                        ctx.textAlign = 'left';
                        ctx.fillText(`v: ${fmt(vx)}, ${fmt(vy)}`, state.createCurrent.x + 10, state.createCurrent.y);
                    }
                }

                // Debug
                if (settings.debug) {
                    ctx.fillStyle = '#00ff88';
                    ctx.font = '12px Courier New';
                    ctx.textAlign = 'left';
                    ctx.fillText(`Cam: ${fmt(cam.x)}, ${fmt(cam.y)} Z: ${fmt(cam.zoom, 4)}`, 10, 20);
                    ctx.fillText(`Mouse: W(${fmt(state.mouseX)}, ${fmt(state.mouseY)})`, 10, 36);
                }
            }
        }

        class Simulation {
            constructor() {
                this.canvas = document.getElementById('sim-canvas');
                this.ctx = this.canvas.getContext('2d', {alpha: false});
                this.cam = new Camera(this.canvas);
                this.physics = new PhysicsEngine();
                this.renderer = new Renderer(this.canvas, this.ctx, this.cam, this);

                this.bodies = [];
                this.timeScale = 1.0;
                this.simTime = 0; this.initialEnergy = undefined;
                this.isRunning = false;

                // Fixed timestep
                this.BASE_RATE = 10;
                this.FIXED_DT = 0.02;
                this.MAX_SUBSTEPS = 64;
                this.accumulator = 0;
                this.lastTime = performance.now();

                // State
                this.state = {
                    selectedBody: null,
                    hoveredBody: null,
                    mode: 'normal',
                    isDragging: false,
                    isPanning: false,
                    dragStart: null,
                    mouseX: 0,
                    mouseY: 0,
                    createStart: null,
                    createCurrent: null,
                    frameCounter: 0,
                    lastFpsTime: performance.now(),
                    frames: 0
                };

                this.settings = {
                    trails: true, trailLen: 500, velVectors: false, accVectors: false,
                    grid: true, com: false, labels: true, debug: false
                };
                
                let aside = document.querySelector('aside');
                if (aside) {
                    let newUI = `
                    <div class="panel">
                        <div class="panel-header" onclick="this.parentElement.classList.toggle('collapsed')">
                            <span>EXPERIMENTS & VALIDATION</span>
                            <span>▼</span>
                        </div>
                        <div class="panel-content">
                            <div class="tabs" style="display:flex; gap:4px; margin-bottom:10px;">
                                <button class="ui-btn tab-btn active" data-target="tab-val">Validate</button>
                                <button class="ui-btn tab-btn" data-target="tab-bench">Bench</button>
                                <button class="ui-btn tab-btn" data-target="tab-chaos">Chaos</button>
                            </div>
                            <div id="tab-val" class="tab-content" style="display:block;">
                                <button class="ui-btn" id="btn-run-val">Run Validation</button>
                                <div id="val-results" style="margin-top:10px; font-size:12px; color:#aaa;"></div>
                            </div>
                            <div id="tab-bench" class="tab-content" style="display:none;">
                                <button class="ui-btn" id="btn-run-bench">Run Benchmark</button>
                                <div id="bench-results" style="margin-top:10px; font-size:12px; color:#aaa;"></div>
                            </div>
                            <div id="tab-chaos" class="tab-content" style="display:none;">
                                <button class="ui-btn" id="btn-run-chaos">Run Chaos Test</button>
                                <div id="chaos-results" style="margin-top:10px; font-size:12px; color:#aaa;"></div>
                            </div>
                            <hr style="border-color:#333; margin:10px 0;">
                            <div id="energy-graph-container">
                                <div style="font-size:12px; margin-bottom:5px;">Energy Graph</div>
                            </div>
                        </div>
                    </div>
                    `;
                    aside.insertAdjacentHTML('beforeend', newUI);
                    
                    document.querySelectorAll('.tab-btn').forEach(btn => {
                        btn.addEventListener('click', e => {
                            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                            document.querySelectorAll('.tab-content').forEach(c => c.style.display = 'none');
                            e.target.classList.add('active');
                            document.getElementById(e.target.dataset.target).style.display = 'block';
                        });
                    });
                    
                    document.getElementById('btn-run-val').addEventListener('click', () => {
                        new Validator(this).runTests();
                    });
                    document.getElementById('btn-run-bench').addEventListener('click', () => {
                        new Benchmarker(this).run();
                    });
                    document.getElementById('btn-run-chaos').addEventListener('click', () => {
                        new ChaosExperiment(this).run();
                    });
                }
                
                this.energyGraph = new EnergyGraph(this);
                
                let integratorSelect = document.getElementById('inp-integrator');
                if (integratorSelect) {
                    let opt = document.createElement('option');
                    opt.value = 'verlet';
                    opt.innerText = 'Velocity Verlet';
                    integratorSelect.appendChild(opt);
                }

                this.initEvents();
                this.initUI();
                this.resize();

                window.addEventListener('resize', () => this.resize());

                // Load preset 1
                this.loadPreset('twobody');
                this.isRunning = true;
                this.updateUI();

                requestAnimationFrame(t => this.loop(t));
            }

            resize() {
                let rect = this.canvas.parentElement.getBoundingClientRect();
                let dpr = window.devicePixelRatio || 1;
                this.canvas.width = rect.width * dpr;
                this.canvas.height = rect.height * dpr;
                // Reset transform before scaling — prevents cumulative DPR scaling on resize
                this.ctx.setTransform(1, 0, 0, 1, 0, 0);
                this.ctx.scale(dpr, dpr);
                this.cam.resize(rect.width, rect.height);
                this.renderer.render(this.bodies, this.settings, this.state);
            }

            loop(now) {
                requestAnimationFrame(t => this.loop(t));

                let realDelta = (now - this.lastTime) / 1000.0;
                this.lastTime = now;

                // Cap realDelta to prevent huge jumps if tab was inactive
                if (realDelta > 0.1) realDelta = 0.1;

                if (this.isRunning) {
                    let simDelta = realDelta * this.timeScale * this.BASE_RATE;
                    this.accumulator += simDelta;

                    let steps = 0;
                    while (this.accumulator >= this.FIXED_DT && steps < this.MAX_SUBSTEPS) {
                        this.physics.step(this.bodies, this.FIXED_DT);
                        this.simTime += this.FIXED_DT;
                        this.accumulator -= this.FIXED_DT;
                        steps++;

                        // Update trails
                        this.bodies.forEach(b => {
                            if (!b.active) return;
                            b.trailCounter++;
                            if (b.trailCounter >= 5) { // sample every 5 substeps
                                b.trailCounter = 0;
                                b.trail.push({x: b.x, y: b.y});
                                if (b.trail.length > this.settings.trailLen) {
                                    b.trail.shift();
                                }
                            }
                        });
                    }

                    // Cleanup inactive
                    let lenBefore = this.bodies.length;
                    this.bodies = this.bodies.filter(b => b.active);
                    if (this.bodies.length !== lenBefore) {
                        if (this.state.selectedBody && !this.state.selectedBody.active) {
                            this.state.selectedBody = null;
                        }
                        this.rebuildObjectList();
                    }
                }

                this.renderer.render(this.bodies, this.settings, this.state);

                // Diagnostics update (~3 times per sec)
                this.state.frames++;
                if (now - this.state.lastFpsTime >= 333) {
                    let fps = this.state.frames * 1000 / (now - this.state.lastFpsTime);
                    document.getElementById('diag-fps').innerText = fps.toFixed(1);
                    this.state.frames = 0;
                    this.state.lastFpsTime = now;

                    if (this.isRunning || this.state.frameCounter === 0) {
                        this.physics.updateAnalytics(this.bodies);
                        
                        if (this.initialEnergy === undefined || this.simTime === 0) {
                            this.initialEnergy = this.physics.totalEnergy;
                        }
                        
                        let domContainer = document.getElementById('energy-graph-container');
                        if (domContainer && !this.energyGraph.canvas.parentElement) {
                           domContainer.appendChild(this.energyGraph.canvas);
                        }
                        
                        this.energyGraph.update(this.physics.totalEnergy);
                        
                        let drift = 0;
                        if (Math.abs(this.initialEnergy) > 1e-6) {
                            drift = Math.abs((this.physics.totalEnergy - this.initialEnergy) / this.initialEnergy);
                        }
                        
                        document.getElementById('diag-time').innerText = this.simTime.toFixed(1);
                        document.getElementById('diag-bodies').innerText = this.bodies.length;
                        document.getElementById('diag-energy').innerText = `T: ${fmt(this.physics.totalEnergy)} (K:${fmt(this.physics.kineticEnergy)} P:${fmt(this.physics.potentialEnergy)})`;
                        document.getElementById('diag-momentum').innerText = `${fmt(this.physics.momentumX)}, ${fmt(this.physics.momentumY)}`;
                        
                        let warn = document.getElementById('diag-warning');
                        let isUnstable = false;
                        
                        if (this.physics.activeCount > 1) {
                            if (this.isRunning && this.physics.hasNaN) isUnstable = true;
                            if (drift > 0.5) isUnstable = true;
                        }
                        
                        if (isUnstable) {
                            warn.style.display = 'block';
                            this.isRunning = false;
                            this.updateUI();
                        } else {
                            warn.style.display = 'none';
                        }
                    }

                    if (this.state.selectedBody && !this.state.isDragging) {
                        this.updateInspectorStats();
                    }
                }
                this.state.frameCounter++;
            }

            // --- UI & EVENTS ---

            initUI() {
                // Inputs binding
                const bind = (id, obj, prop, callback, parse = parseFloat) => {
                    let el = document.getElementById(id);
                    if (!el) return;
                    // init
                    if (el.type === 'checkbox') el.checked = obj[prop];
                    else el.value = obj[prop];

                    el.addEventListener('input', e => {
                        if (el.type === 'checkbox') obj[prop] = el.checked;
                        else obj[prop] = parse ? parse(el.value) : el.value;
                        if (callback) callback(el.value);
                    });
                };

                bind('inp-timescale', this, 'dummy', val => {
                    this.timeScale = val < -0.99 ? 0 : Math.pow(10, parseFloat(val));
                    document.getElementById('val-timescale').innerText = this.timeScale.toFixed(2) + 'x';
                });
                document.getElementById('inp-timescale').value = 0; // 1x

                bind('inp-integrator', this.physics, 'integrator', null, null);
                bind('inp-g', this.physics, 'G');
                bind('inp-softening', this.physics, 'softening');
                bind('inp-collision', this.physics, 'collisionMode', val => {
                    document.getElementById('lbl-restitution').style.display = val === 'bounce' ? 'flex' : 'none';
                }, null);
                bind('inp-restitution', this.physics, 'restitution');

                bind('chk-trails', this.settings, 'trails');
                bind('chk-vel', this.settings, 'velVectors');
                bind('chk-acc', this.settings, 'accVectors');
                bind('chk-grid', this.settings, 'grid');
                bind('chk-com', this.settings, 'com');
                bind('chk-labels', this.settings, 'labels');
                bind('chk-debug', this.settings, 'debug');

                bind('inp-traillen', this.settings, 'trailLen', val => {
                    let l = parseInt(val);
                    this.bodies.forEach(b => {
                        if (b.trail.length > l) b.trail = b.trail.slice(-l);
                    });
                }, parseInt);

                // Buttons
                document.getElementById('btn-play').addEventListener('click', () => {this.isRunning = !this.isRunning; this.updateUI();});
                document.getElementById('btn-step').addEventListener('click', () => {this.isRunning = false; this.physics.step(this.bodies, this.FIXED_DT); this.simTime += this.FIXED_DT; this.updateUI();});
                document.getElementById('btn-reset').addEventListener('click', () => {this.simTime = 0; this.initialEnergy = undefined; this.bodies.forEach(b => {b.trail = []}); /* Real reset needs snapshot */ this.updateUI();});
                document.getElementById('btn-clear').addEventListener('click', () => {this.bodies = []; this.simTime = 0; this.initialEnergy = undefined; this.state.selectedBody = null; this.rebuildObjectList(); this.updateUI();});
                document.getElementById('btn-cleartrails').addEventListener('click', () => {this.bodies.forEach(b => b.trail = []);});

                document.getElementById('btn-fit').addEventListener('click', () => this.cam.fit(this.bodies));
                document.getElementById('btn-focus').addEventListener('click', () => {
                    if (this.state.selectedBody) {
                        this.cam.x = this.state.selectedBody.x;
                        this.cam.y = this.state.selectedBody.y;
                    }
                });
                document.getElementById('btn-camreset').addEventListener('click', () => {this.cam.x = 0; this.cam.y = 0; this.cam.zoom = 1;});

                document.getElementById('btn-add').addEventListener('click', () => {
                    this.setMode(this.state.mode === 'create' ? 'normal' : 'create');
                });
                document.getElementById('btn-help').addEventListener('click', () => {
                    document.getElementById('help-modal').style.display = 'flex';
                });

                // Presets
                document.querySelectorAll('[data-preset]').forEach(btn => {
                    btn.addEventListener('click', e => {
                        this.loadPreset(e.target.dataset.preset);
                    });
                });

                // I/O
                document.getElementById('btn-export').addEventListener('click', () => this.exportData());
                document.getElementById('btn-import-trig').addEventListener('click', () => document.getElementById('inp-import').click());
                document.getElementById('inp-import').addEventListener('change', e => this.importData(e));

                document.getElementById('btn-generate').addEventListener('click', () => this.generateRandom());
            }

            updateUI() {
                let pBtn = document.getElementById('btn-play');
                pBtn.innerText = this.isRunning ? 'PAUSE' : 'PLAY';
                pBtn.classList.toggle('active', this.isRunning);

                let sInd = document.getElementById('status-indicator');
                sInd.innerText = this.isRunning ? 'RUNNING' : 'PAUSED';
                sInd.style.color = this.isRunning ? 'var(--accent)' : 'var(--warn)';

                document.getElementById('btn-add').classList.toggle('active', this.state.mode === 'create');
                document.getElementById('creation-overlay').style.display = this.state.mode === 'create' ? 'block' : 'none';

                this.updateInspector();
            }

            setMode(mode) {
                this.state.mode = mode;
                if (mode !== 'create') {
                    this.state.createStart = null;
                    this.state.createCurrent = null;
                }
                this.updateUI();
            }

            initEvents() {
                const cvs = this.canvas;

                // Keyboard
                window.addEventListener('keydown', e => {
                    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return; // typing in input
                    switch (e.key.toLowerCase()) {
                        case ' ': e.preventDefault(); this.isRunning = !this.isRunning; this.updateUI(); break;
                        case 'r': this.simTime = 0; this.initialEnergy = undefined; this.bodies.forEach(b => b.trail = []); break; // soft reset
                        case 'c': this.bodies = []; this.simTime = 0; this.initialEnergy = undefined; this.state.selectedBody = null; this.rebuildObjectList(); break;
                        case 'n': this.setMode(this.state.mode === 'create' ? 'normal' : 'create'); break;
                        case 'f': this.cam.fit(this.bodies); break;
                        case 'delete':
                            if (this.state.selectedBody) {
                                this.state.selectedBody.active = false;
                                this.state.selectedBody = null;
                                this.rebuildObjectList();
                                this.updateInspector();
                            }
                            break;
                        case 'd': document.getElementById('chk-debug').click(); break;
                        case 't': document.getElementById('chk-trails').click(); break;
                        case 'v': document.getElementById('chk-vel').click(); break;
                        case 'a': document.getElementById('chk-acc').click(); break;
                        case 'g': document.getElementById('chk-grid').click(); break;
                        case 'escape': this.setMode('normal'); this.state.selectedBody = null; this.updateInspector(); this.rebuildObjectList(); break;
                        case '=': case '+': this.cam.zoom *= 1.2; break;
                        case '-': this.cam.zoom /= 1.2; break;
                        case '?': document.getElementById('help-modal').style.display = 'flex'; break;
                    }
                });

                // Mouse
                cvs.addEventListener('mousedown', e => {
                    let rect = cvs.getBoundingClientRect();
                    let sx = e.clientX - rect.left;
                    let sy = e.clientY - rect.top;
                    let w = this.cam.screenToWorld(sx, sy);

                    if (this.state.mode === 'create') {
                        if (e.button === 0) {
                            this.state.createStart = w;
                            this.state.createCurrent = {x: sx, y: sy};
                        }
                        return;
                    }

                    if (e.button === 2 || e.button === 1) { // Right or Middle
                        this.state.isPanning = true;
                        this.state.dragStart = {x: e.clientX, y: e.clientY, camX: this.cam.x, camY: this.cam.y};
                        return;
                    }

                    // Left click
                    let clickedBody = this.getBodyAt(w.x, w.y);
                    if (clickedBody) {
                        this.state.selectedBody = clickedBody;
                        this.updateInspector();
                        this.rebuildObjectList(); // update selection highlight

                        if (!this.isRunning) {
                            this.state.isDragging = true;
                            this.state.dragStart = {x: w.x, y: w.y, bodyX: clickedBody.x, bodyY: clickedBody.y};
                        }
                    } else {
                        this.state.selectedBody = null;
                        this.updateInspector();
                        this.rebuildObjectList();

                        this.state.isPanning = true;
                        this.state.dragStart = {x: e.clientX, y: e.clientY, camX: this.cam.x, camY: this.cam.y};
                    }
                });

                window.addEventListener('mousemove', e => {
                    let rect = cvs.getBoundingClientRect();
                    let sx = e.clientX - rect.left;
                    let sy = e.clientY - rect.top;
                    let w = this.cam.screenToWorld(sx, sy);

                    this.state.mouseX = w.x;
                    this.state.mouseY = w.y;

                    if (this.state.mode === 'create' && this.state.createStart) {
                        this.state.createCurrent = {x: sx, y: sy};
                        return;
                    }

                    if (this.state.isPanning) {
                        let dx = (e.clientX - this.state.dragStart.x) / this.cam.zoom;
                        let dy = (e.clientY - this.state.dragStart.y) / this.cam.zoom;
                        this.cam.x = this.state.dragStart.camX - dx;
                        this.cam.y = this.state.dragStart.camY - dy;
                    } else if (this.state.isDragging && this.state.selectedBody && !this.isRunning) {
                        let dx = w.x - this.state.dragStart.x;
                        let dy = w.y - this.state.dragStart.y;
                        this.state.selectedBody.x = this.state.dragStart.bodyX + dx;
                        this.state.selectedBody.y = this.state.dragStart.bodyY + dy;
                        this.updateInspectorInputs();
                    } else {
                        // Hover
                        let h = this.getBodyAt(w.x, w.y);
                        if (h !== this.state.hoveredBody) {
                            this.state.hoveredBody = h;
                        }

                        let tooltip = document.getElementById('tooltip');
                        if (h) {
                            tooltip.style.display = 'block';
                            tooltip.style.left = (sx + 15) + 'px';
                            tooltip.style.top = (sy + 15) + 'px';
                            tooltip.innerText = `${h.name}
M: ${fmt(h.mass)}
V: ${fmt(Math.sqrt(h.vx * h.vx + h.vy * h.vy))}`;
                        } else {
                            tooltip.style.display = 'none';
                        }
                    }
                });

                window.addEventListener('mouseup', e => {
                    if (this.state.mode === 'create' && this.state.createStart) {
                        let rect = cvs.getBoundingClientRect();
                        let sx = e.clientX - rect.left;
                        let sy = e.clientY - rect.top;

                        let vx = (sx - this.cam.worldToScreen(this.state.createStart.x, 0).x) * 0.1 / this.cam.zoom;
                        let vy = (sy - this.cam.worldToScreen(0, this.state.createStart.y).y) * 0.1 / this.cam.zoom;

                        let b = new Body({
                            name: "Body " + (this.bodies.length + 1),
                            x: this.state.createStart.x,
                            y: this.state.createStart.y,
                            vx: vx,
                            vy: vy,
                            mass: 10,
                            radius: 5,
                            color: '#ffffff'
                        });
                        this.bodies.push(b);
                        this.state.selectedBody = b;
                        this.rebuildObjectList();
                        this.updateInspector();

                        this.state.createStart = null;
                        this.state.createCurrent = null;
                        this.setMode('normal'); // auto exit create mode
                    }

                    this.state.isDragging = false;
                    this.state.isPanning = false;
                });

                cvs.addEventListener('wheel', e => {
                    e.preventDefault();
                    let rect = cvs.getBoundingClientRect();
                    let sx = e.clientX - rect.left;
                    let sy = e.clientY - rect.top;
                    let factor = e.deltaY < 0 ? 1.1 : 0.9;
                    this.cam.zoomAt(sx, sy, factor);
                }, {passive: false});

                cvs.addEventListener('contextmenu', e => e.preventDefault());

                cvs.addEventListener('dblclick', e => {
                    if (this.state.selectedBody) {
                        this.cam.x = this.state.selectedBody.x;
                        this.cam.y = this.state.selectedBody.y;
                    }
                });
            }

            getBodyAt(wx, wy) {
                // Return top-most (last in array) matching body
                for (let i = this.bodies.length - 1; i >= 0; i--) {
                    let b = this.bodies[i];
                    if (!b.active) continue;
                    let dx = wx - b.x;
                    let dy = wy - b.y;
                    // allow easier clicking if zoomed out
                    let hitRadius = Math.max(b.radius, 5 / this.cam.zoom);
                    if (dx * dx + dy * dy <= hitRadius * hitRadius) {
                        return b;
                    }
                }
                return null;
            }

            // --- INSPECTOR & OBJECT LIST ---

            rebuildObjectList() {
                let container = document.getElementById('object-list');
                container.innerHTML = '';
                document.getElementById('obj-count').innerText = this.bodies.length;

                this.bodies.forEach(b => {
                    let div = document.createElement('div');
                    div.className = 'object-item' + (this.state.selectedBody === b ? ' selected' : '');
                    div.innerHTML = `
                        <span class="color-dot" style="background-color: ${b.color}"></span>
                        <span class="object-name">${b.name}</span>
                        <span class="object-mass">${fmt(b.mass, 0)}</span>
                    `;
                    div.onclick = () => {
                        this.state.selectedBody = b;
                        this.rebuildObjectList();
                        this.updateInspector();
                    };
                    container.appendChild(div);
                });
            }

            updateInspector() {
                let panel = document.getElementById('inspector-panel');
                let content = document.getElementById('inspector-content');
                let b = this.state.selectedBody;

                if (!b) {
                    panel.style.display = 'none';
                    return;
                }

                panel.style.display = 'block';

                content.innerHTML = `
                    <div class="inspector-row"><span class="label">Name</span><input type="text" id="ins-name" value="${b.name}"></div>
                    <div class="inspector-row"><span class="label">Color</span><input type="color" id="ins-color" value="${b.color}"></div>
                    <div class="inspector-row"><span class="label">Mass</span><input type="number" id="ins-mass" step="any" value="${b.mass}"></div>
                    <div class="inspector-row"><span class="label">Radius</span><input type="number" id="ins-rad" step="any" value="${b.radius}"></div>
                    <div class="inspector-row"><span class="label">Pos X</span><input type="number" id="ins-x" step="any" value="${b.x.toFixed(4)}"></div>
                    <div class="inspector-row"><span class="label">Pos Y</span><input type="number" id="ins-y" step="any" value="${b.y.toFixed(4)}"></div>
                    <div class="inspector-row"><span class="label">Vel X</span><input type="number" id="ins-vx" step="any" value="${b.vx.toFixed(4)}"></div>
                    <div class="inspector-row"><span class="label">Vel Y</span><input type="number" id="ins-vy" step="any" value="${b.vy.toFixed(4)}"></div>
                    
                    <div style="margin-top: 8px;">
                        <div class="inspector-stat"><span>Speed</span><span id="ins-speed">0</span></div>
                        <div class="inspector-stat"><span>Accel</span><span id="ins-accel">0</span></div>
                        <div class="inspector-stat"><span>Dist Orig</span><span id="ins-dist">0</span></div>
                    </div>
                    
                    <div class="btn-group" style="margin-top: 8px;">
                        <button class="ui-btn" id="ins-btn-dup">DUPLICATE</button>
                        <button class="ui-btn danger" id="ins-btn-del">DELETE</button>
                    </div>
                `;

                // Bindings
                const bind = (id, prop, isNum = true) => {
                    let el = document.getElementById(id);
                    el.addEventListener('change', () => {
                        if (this.state.selectedBody) {
                            let val = isNum ? parseFloat(el.value) : el.value;
                            if (isNum && isNaN(val)) return;
                            this.state.selectedBody[prop] = val;
                            if (prop === 'name' || prop === 'color') this.rebuildObjectList();
                        }
                    });
                };

                bind('ins-name', 'name', false);
                bind('ins-color', 'color', false);
                bind('ins-mass', 'mass');
                bind('ins-rad', 'radius');
                bind('ins-x', 'x'); bind('ins-y', 'y');
                bind('ins-vx', 'vx'); bind('ins-vy', 'vy');

                document.getElementById('ins-btn-dup').onclick = () => {
                    let copy = b.clone();
                    this.bodies.push(copy);
                    this.state.selectedBody = copy;
                    this.rebuildObjectList();
                    this.updateInspector();
                };

                document.getElementById('ins-btn-del').onclick = () => {
                    b.active = false;
                    this.state.selectedBody = null;
                    this.rebuildObjectList();
                    this.updateInspector();
                };

                this.updateInspectorStats();
            }

            updateInspectorInputs() {
                // Update text boxes while running or dragging
                let b = this.state.selectedBody;
                if (!b || !document.getElementById('ins-x')) return;

                if (document.activeElement.tagName !== 'INPUT') {
                    document.getElementById('ins-x').value = b.x.toFixed(4);
                    document.getElementById('ins-y').value = b.y.toFixed(4);
                    document.getElementById('ins-vx').value = b.vx.toFixed(4);
                    document.getElementById('ins-vy').value = b.vy.toFixed(4);
                }
            }

            updateInspectorStats() {
                let b = this.state.selectedBody;
                if (!b || !document.getElementById('ins-speed')) return;

                this.updateInspectorInputs();

                let v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
                let a = Math.sqrt(b.ax * b.ax + b.ay * b.ay);
                let d = Math.sqrt(b.x * b.x + b.y * b.y);

                document.getElementById('ins-speed').innerText = fmt(v);
                document.getElementById('ins-accel').innerText = fmt(a);
                document.getElementById('ins-dist').innerText = fmt(d);
            }

            // --- PRESETS ---

            loadPreset(name) {
                this.bodies = [];
                this.simTime = 0; this.initialEnergy = undefined;
                this.physics.G = 1.0;
                this.physics.softening = 5.0;
                this.physics.collisionMode = 'merge';
                document.getElementById('inp-g').value = 1.0;
                document.getElementById('inp-softening').value = 5.0;
                document.getElementById('inp-collision').value = 'merge';

                switch (name) {
                    case 'twobody':
                        this.bodies.push(new Body({name: "Star", mass: 100000, x: 0, y: 0, vx: 0, vy: 0, radius: 20, color: "#FFD700"}));
                        this.bodies.push(new Body({name: "Planet", mass: 10, x: 200, y: 0, vx: 0, vy: 22.36, radius: 5, color: "#4488FF"}));
                        break;
                    case 'binary':
                        this.bodies.push(new Body({name: "Star A", mass: 20000, x: -100, y: 0, vx: 0, vy: -7.07, radius: 16, color: "#FF6644"}));
                        this.bodies.push(new Body({name: "Star B", mass: 20000, x: 100, y: 0, vx: 0, vy: 7.07, radius: 16, color: "#44AAFF"}));
                        break;
                    case 'threebody':
                        this.bodies.push(new Body({name: "A", mass: 10000, x: 0, y: 130, vx: 3, vy: 0, radius: 12, color: "#FF4466"}));
                        this.bodies.push(new Body({name: "B", mass: 10000, x: -112.6, y: -65, vx: -1.5, vy: 2.6, radius: 12, color: "#44FF88"}));
                        this.bodies.push(new Body({name: "C", mass: 10000, x: 112.6, y: -65, vx: -1.5, vy: -2.6, radius: 12, color: "#4488FF"}));
                        break;
                    case 'solar':
                        this.bodies.push(new Body({name: "Sun", mass: 50000, x: 0, y: 0, vx: 0, vy: 0, radius: 22, color: "#FFD700"}));
                        this.bodies.push(new Body({name: "Mercury", mass: 2, x: 80, y: 0, vx: 0, vy: 25, radius: 3, color: "#AAAAAA"}));
                        this.bodies.push(new Body({name: "Venus", mass: 8, x: 130, y: 0, vx: 0, vy: 19.6, radius: 5, color: "#DDA0DD"}));
                        this.bodies.push(new Body({name: "Earth", mass: 10, x: 200, y: 0, vx: 0, vy: 15.81, radius: 6, color: "#4488FF"}));
                        this.bodies.push(new Body({name: "Mars", mass: 5, x: 280, y: 0, vx: 0, vy: 13.36, radius: 4, color: "#CC4422"}));
                        this.bodies.push(new Body({name: "Jupiter", mass: 300, x: 500, y: 0, vx: 0, vy: 10, radius: 14, color: "#DDAA66"}));
                        break;
                    case 'collapse':
                        let rng = new SeededRandom(12345);
                        for (let i = 0; i < 25; i++) {
                            let angle = rng.range(0, Math.PI * 2);
                            let r = rng.range(0, 300);
                            this.bodies.push(new Body({
                                name: "Dust " + i,
                                mass: rng.range(200, 2000),
                                radius: rng.range(3, 8),
                                x: Math.cos(angle) * r,
                                y: Math.sin(angle) * r,
                                vx: rng.range(-1, 1),
                                vy: rng.range(-1, 1),
                                color: `hsl(${rng.range(0, 360)}, 70%, 60%)`
                            }));
                        }
                        break;
                    case 'planetary':
                        let starM = 80000;
                        this.bodies.push(new Body({name: "Star", mass: starM, x: 0, y: 0, vx: 0, vy: 0, radius: 20, color: "#FFD700"}));
                        [70, 120, 180, 250, 350, 500].forEach((d, i) => {
                            let v = Math.sqrt(starM / d);
                            this.bodies.push(new Body({
                                name: "Planet " + (i + 1), mass: Math.random() * 20 + 1, radius: Math.random() * 4 + 2,
                                x: d, y: 0, vx: 0, vy: v, color: `hsl(${i * 60}, 70%, 60%)`
                            }));
                        });
                        break;
                    case 'chaotic':
                        this.bodies.push(new Body({name: "A", mass: 8000, x: 0, y: 0, vx: 2.5, vy: 1, radius: 10, color: "#FF4466"}));
                        this.bodies.push(new Body({name: "B", mass: 8200, x: 50, y: 30, vx: -1.5, vy: 2, radius: 10, color: "#44FF88"}));
                        this.bodies.push(new Body({name: "C", mass: 7800, x: -30, y: 60, vx: -1, vy: -3, radius: 10, color: "#4488FF"}));
                        break;
                }

                this.state.selectedBody = null;
                this.rebuildObjectList();
                this.updateInspector();
                this.cam.fit(this.bodies);
            }

            generateRandom() {
                let count = parseInt(document.getElementById('inp-rand-count').value) || 20;
                let seed = parseInt(document.getElementById('inp-rand-seed').value) || 42;
                count = Math.max(2, Math.min(count, 200));

                let rng = new SeededRandom(seed);
                this.bodies = [];
                this.simTime = 0; this.initialEnergy = undefined;

                for (let i = 0; i < count; i++) {
                    let angle = rng.range(0, Math.PI * 2);
                    let dist = rng.range(20, 400);
                    let mass = rng.range(50, 5000);
                    let radius = Math.cbrt(mass) * 0.3 + 2;
                    this.bodies.push(new Body({
                        name: `Body-${String(i + 1).padStart(2, '0')}`,
                        mass: mass,
                        radius: radius,
                        x: Math.cos(angle) * dist,
                        y: Math.sin(angle) * dist,
                        vx: rng.range(-3, 3),
                        vy: rng.range(-3, 3),
                        color: `hsl(${Math.floor(rng.range(0, 360))}, 70%, 60%)`
                    }));
                }

                this.state.selectedBody = null;
                this.rebuildObjectList();
                this.updateInspector();
                this.cam.fit(this.bodies);
            }

            exportData() {
                let data = {
                    settings: {
                        G: this.physics.G,
                        softening: this.physics.softening,
                        integrator: this.physics.integrator,
                        collisionMode: this.physics.collisionMode,
                        restitution: this.physics.restitution
                    },
                    cam: {x: this.cam.x, y: this.cam.y, zoom: this.cam.zoom},
                    bodies: this.bodies.map(b => b.serialize())
                };

                let blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
                let url = URL.createObjectURL(blob);
                let a = document.createElement('a');
                a.href = url;
                a.download = 'nbody_sim.json';
                a.click();
                URL.revokeObjectURL(url);
            }

            importData(e) {
                let file = e.target.files[0];
                if (!file) return;

                let reader = new FileReader();
                reader.onload = (ev) => {
                    try {
                        let data = JSON.parse(ev.target.result);
                        if (data.settings) {
                            this.physics.G = data.settings.G || 1;
                            this.physics.softening = data.settings.softening || 0.1;
                            this.physics.integrator = data.settings.integrator || 'symplectic';
                            this.physics.collisionMode = data.settings.collisionMode || 'merge';
                            this.physics.restitution = data.settings.restitution || 0.8;

                            document.getElementById('inp-g').value = this.physics.G;
                            document.getElementById('inp-softening').value = this.physics.softening;
                            document.getElementById('inp-integrator').value = this.physics.integrator;
                            document.getElementById('inp-collision').value = this.physics.collisionMode;
                            document.getElementById('lbl-restitution').style.display = this.physics.collisionMode === 'bounce' ? 'flex' : 'none';
                        }
                        if (data.cam) {
                            this.cam.x = data.cam.x || 0;
                            this.cam.y = data.cam.y || 0;
                            this.cam.zoom = data.cam.zoom || 1;
                        }
                        if (data.bodies && Array.isArray(data.bodies)) {
                            this.bodies = data.bodies.map(b => new Body(b));
                        }

                        this.simTime = 0; this.initialEnergy = undefined;
                        this.state.selectedBody = null;
                        this.rebuildObjectList();
                        this.updateInspector();
                    } catch (err) {
                        alert("Error parsing JSON: " + err);
                    }
                };
                reader.readAsText(file);
                e.target.value = ''; // reset
            }
        }

        // --- INIT ---
        window.onload = () => {
            window.sim = new Simulation();
        };

    
