// Physics of a body made of jointed parts.
//
// Parts are rigid boxes in a tree. Each joint has up to two hinges, one about the
// z axis of the part (swing) and one about its y axis (flap). The equations of
// motion are solved with the articulated-body algorithm (Featherstone 2008), with
// all vectors written in world axes about one common point, which moves with the
// first part.
//
// Forces that depend strongly on speed or depth (contact, friction, drag, muscle)
// enter implicitly: their slope is added to the inertia that they act on. That
// keeps light limbs stable at steps of several milliseconds.
//
// The medium pushes on every face with density * area * speed^2, along the normal
// of the face only. A thin plate therefore feels drag when it moves broadside,
// little when it cuts edgewise, and lift in between. Buoyancy follows from the
// density too. Nothing here is specific to wings or fins.
//
// Motion vectors hold (angular, linear) and force vectors (torque, force).

import { DENSITY } from "./growth.js";

export const GRAVITY = 9.8;
const FACE = 1; // force on a face: FACE * density * area * speed^2, about a drag coefficient of 2

export class Linkage {
  constructor(parts, opts = {}) {
    this.o = { gravity: GRAVITY, medium: 1.2, friction: 0.9, floor: true, ...opts };
    this.parts = parts;
    // One link per hinge. The first hinge of a joint with two has no mass.
    const links = [{ part: 0, parent: -1 }];
    const last = [0];
    parts.forEach((p, i) => {
      if (i === 0) return;
      const axes = [];
      if (p.swing > 0.05) axes.push({ axis: 2, reach: p.swing });
      if (p.flap > 0.05) axes.push({ axis: 1, reach: p.flap });
      if (!axes.length) axes.push({ axis: 1, reach: 0 }); // a stiff joint
      let from = last[p.parent];
      axes.forEach((a, k) => {
        links.push({ part: k === axes.length - 1 ? i : -1, joint: i, first: k === 0, parent: from, sign: p.flip < 0 ? -1 : 1, ...a });
        from = links.length - 1;
      });
      last[i] = from;
    });
    this.links = links;
    const n = (this.n = links.length);
    this.mass = parts.reduce((s, p) => s + p.mass, 0);
    this.q = new Float64Array(n);
    this.qd = new Float64Array(n);
    this.target = new Float64Array(n); // where the muscle pulls, in radians
    this.kp = new Float64Array(n);
    this.kd = new Float64Array(n);
    this.max = new Float64Array(n); // largest torque of the muscle
    this.torque = new Float64Array(n);
    this.qdd = new Float64Array(n);
    // Corners that touch the ground: what was found when the step was last solved.
    const corners = 4 * parts.length;
    this.touch = new Float64Array(9 * corners);
    this.touches = 0;
    this.known = new Uint8Array(corners);
    this.lifted = new Uint8Array(corners);
    this.slide = new Float64Array(corners);
    this.press = new Float64Array(corners);
    this.S = new Float64Array(6 * n);
    this.v = new Float64Array(6 * n);
    this.a = new Float64Array(6 * n);
    this.c = new Float64Array(6 * n);
    this.I = new Float64Array(36 * n);
    this.p = new Float64Array(6 * n);
    this.U = new Float64Array(6 * n);
    this.D = new Float64Array(n);
    this.u = new Float64Array(n);
    this.R = new Float64Array(9 * n); // axes of each link, in world terms
    this.x = new Float64Array(3 * n); // joint of each link, relative to the first part
    this.turn = links.map((l) => (l.first ? Float64Array.from(parts[l.joint].turn) : null));
    this.pos = [0, 0, 0];
    this.quat = [0, 0, 0, 1]; // half a turn about z: the x axis of the first part points back
    this.vel = new Float64Array(6); // of the first part, about its joint
    this.load = new Float64Array(parts.length); // normal force on each part, in newtons
    this.push = 0; // work done by muscles so far, positive part only
    this.lift = 0; // upward force of the medium, for display
    const inertia = (p) => {
      const m = p.mass / 12;
      return [m * (p.width ** 2 + p.thickness ** 2), m * (p.length ** 2 + p.thickness ** 2), m * (p.length ** 2 + p.width ** 2)];
    };
    this.J = parts.map(inertia);
    this.pose();
  }
  // World axes and joints of all links, and their motion.
  pose() {
    const { links, R, x, S, v, c, q, qd, parts } = this;
    const [w, X, Y, Z] = this.quat; // the scalar part comes first
    R[0] = 1 - 2 * (Y * Y + Z * Z), R[1] = 2 * (X * Y - w * Z), R[2] = 2 * (X * Z + w * Y);
    R[3] = 2 * (X * Y + w * Z), R[4] = 1 - 2 * (X * X + Z * Z), R[5] = 2 * (Y * Z - w * X);
    R[6] = 2 * (X * Z - w * Y), R[7] = 2 * (Y * Z + w * X), R[8] = 1 - 2 * (X * X + Y * Y);
    x[0] = x[1] = x[2] = 0;
    for (let k = 0; k < 6; k++) v[k] = this.vel[k];
    for (let i = 1; i < links.length; i++) {
      const l = links[i];
      const P = 9 * l.parent;
      const o = 9 * i;
      const xp = 3 * l.parent;
      let A = R;
      let ao = P;
      if (l.first) {
        const off = parts[l.joint].offset;
        for (let k = 0; k < 3; k++) x[3 * i + k] = x[xp + k] + R[P + 3 * k] * off[0] + R[P + 3 * k + 1] * off[1];
        const T = this.turn[i];
        A = this.tmp ||= new Float64Array(9);
        ao = 0;
        for (let r = 0; r < 3; r++)
          for (let k = 0; k < 3; k++) A[3 * r + k] = R[P + 3 * r] * T[k] + R[P + 3 * r + 1] * T[3 + k] + R[P + 3 * r + 2] * T[6 + k];
      } else for (let k = 0; k < 3; k++) x[3 * i + k] = x[xp + k];
      const cs = Math.cos(q[i]);
      const sn = Math.sin(q[i]);
      const j = l.axis;
      for (let r = 0; r < 3; r++) {
        const a0 = A[ao + 3 * r];
        const a1 = A[ao + 3 * r + 1];
        const a2 = A[ao + 3 * r + 2];
        if (j === 2) (R[o + 3 * r] = cs * a0 + sn * a1), (R[o + 3 * r + 1] = -sn * a0 + cs * a1), (R[o + 3 * r + 2] = a2);
        else (R[o + 3 * r] = cs * a0 - sn * a2), (R[o + 3 * r + 1] = a1), (R[o + 3 * r + 2] = sn * a0 + cs * a2);
      }
      const s = 6 * i;
      const ax = R[o + j];
      const ay = R[o + 3 + j];
      const az = R[o + 6 + j];
      const px = x[3 * i];
      const py = x[3 * i + 1];
      const pz = x[3 * i + 2];
      S[s] = ax, S[s + 1] = ay, S[s + 2] = az;
      S[s + 3] = py * az - pz * ay, S[s + 4] = pz * ax - px * az, S[s + 5] = px * ay - py * ax;
      const vp = 6 * l.parent;
      for (let k = 0; k < 6; k++) v[s + k] = v[vp + k] + S[s + k] * qd[i];
      // c = v x (S qd)
      const [w0, w1, w2, u0, u1, u2] = [v[s], v[s + 1], v[s + 2], v[s + 3], v[s + 4], v[s + 5]];
      const h = qd[i];
      c[s] = h * (w1 * S[s + 2] - w2 * S[s + 1]);
      c[s + 1] = h * (w2 * S[s] - w0 * S[s + 2]);
      c[s + 2] = h * (w0 * S[s + 1] - w1 * S[s]);
      c[s + 3] = h * (w1 * S[s + 5] - w2 * S[s + 4] + u1 * S[s + 2] - u2 * S[s + 1]);
      c[s + 4] = h * (w2 * S[s + 3] - w0 * S[s + 5] + u2 * S[s] - u0 * S[s + 2]);
      c[s + 5] = h * (w0 * S[s + 4] - w1 * S[s + 3] + u0 * S[s + 1] - u1 * S[s]);
    }
  }
  // A force that acts on link i at point r and weakens with speed: the push at
  // the present speed, and its slope C along the unit vector d.
  apply(i, rx, ry, rz, dx, dy, dz, F, C, h) {
    const p = 6 * i;
    const I = 36 * i;
    const t0 = ry * dz - rz * dy;
    const t1 = rz * dx - rx * dz;
    const t2 = rx * dy - ry * dx;
    const J = this.jac;
    J[0] = t0, J[1] = t1, J[2] = t2, J[3] = dx, J[4] = dy, J[5] = dz;
    for (let a = 0; a < 6; a++) {
      this.p[p + a] -= J[a] * F;
      const k = h * C * J[a];
      if (k !== 0) for (let b = 0; b < 6; b++) this.I[I + 6 * a + b] += k * J[b];
    }
  }
  forces(h) {
    const { links, parts, R, x, v, I, p, o, load } = this;
    this.jac ||= new Float64Array(6);
    this.touches = 0;
    I.fill(0);
    p.fill(0);
    load.fill(0);
    this.lift = 0;
    const mg = this.mass * (GRAVITY + 1e-9);
    const kc = mg / 0.01; // the whole weight on one point sinks it by 1 cm
    const cc = 2 * Math.sqrt(kc * this.mass * 0.1);
    for (let i = 0; i < links.length; i++) {
      const b = links[i].part;
      if (b < 0) continue;
      const P = parts[b];
      const r = 9 * i;
      const s = 6 * i;
      const X = 3 * i;
      const m = P.mass;
      const J = this.J[b];
      const half = P.length / 2;
      const cx = x[X] + R[r] * half;
      const cy = x[X + 1] + R[r + 3] * half;
      const cz = x[X + 2] + R[r + 6] * half;
      // Inertia about the common point: [Jw - m cx cx, m cx; -m cx, m]
      const K = 36 * i;
      for (let a = 0; a < 3; a++)
        for (let k = a; k < 3; k++) {
          const w = R[r + 3 * a] * J[0] * R[r + 3 * k] + R[r + 3 * a + 1] * J[1] * R[r + 3 * k + 1] + R[r + 3 * a + 2] * J[2] * R[r + 3 * k + 2];
          I[K + 6 * a + k] = I[K + 6 * k + a] = w;
        }
      I[K] += m * (cy * cy + cz * cz), I[K + 7] += m * (cx * cx + cz * cz), I[K + 14] += m * (cx * cx + cy * cy);
      I[K + 1] -= m * cx * cy, I[K + 6] -= m * cx * cy, I[K + 2] -= m * cx * cz, I[K + 12] -= m * cx * cz, I[K + 8] -= m * cy * cz, I[K + 13] -= m * cy * cz;
      I[K + 4] = -m * cz, I[K + 5] = m * cy, I[K + 9] = m * cz, I[K + 11] = -m * cx, I[K + 15] = -m * cy, I[K + 16] = m * cx;
      I[K + 24] = -m * cz, I[K + 30] = m * cy, I[K + 19] = m * cz, I[K + 31] = -m * cx, I[K + 20] = -m * cy, I[K + 26] = m * cx;
      I[K + 21] = I[K + 28] = I[K + 35] = m;
      // p = v x* (I v)
      const [w0, w1, w2, u0, u1, u2] = [v[s], v[s + 1], v[s + 2], v[s + 3], v[s + 4], v[s + 5]];
      const f = (this.mom ||= new Float64Array(6));
      for (let a = 0; a < 6; a++) {
        let t = 0;
        for (let k = 0; k < 6; k++) t += I[K + 6 * a + k] * v[s + k];
        f[a] = t;
      }
      p[s] = w1 * f[2] - w2 * f[1] + u1 * f[5] - u2 * f[4];
      p[s + 1] = w2 * f[0] - w0 * f[2] + u2 * f[3] - u0 * f[5];
      p[s + 2] = w0 * f[1] - w1 * f[0] + u0 * f[4] - u1 * f[3];
      p[s + 3] = w1 * f[5] - w2 * f[4];
      p[s + 4] = w2 * f[3] - w0 * f[5];
      p[s + 5] = w0 * f[4] - w1 * f[3];
      // Weight less buoyancy, at the center.
      this.apply(i, cx, cy, cz, 0, 0, 1, -m * o.gravity * (1 - o.medium / DENSITY), 0, h);
      // The medium, on two halves of the part, so that a beating plate feels the
      // faster motion of its tip.
      if (o.medium > 0) {
        for (let e = 0; e < 2; e++) {
          const along = P.length * (e ? 0.75 : 0.25);
          const qx = x[X] + R[r] * along;
          const qy = x[X + 1] + R[r + 3] * along;
          const qz = x[X + 2] + R[r + 6] * along;
          const vx = u0 + w1 * qz - w2 * qy;
          const vy = u1 + w2 * qx - w0 * qz;
          const vz = u2 + w0 * qy - w1 * qx;
          for (let k = 0; k < 3; k++) {
            if (k === 0 && !e) continue; // the end faces belong to the outer half
            const area = k === 0 ? P.width * P.thickness : (P.length / 2) * (k === 1 ? P.thickness : P.width);
            const nx = R[r + k];
            const ny = R[r + 3 + k];
            const nz = R[r + 6 + k];
            const vn = vx * nx + vy * ny + vz * nz;
            const C = FACE * o.medium * area * Math.abs(vn);
            this.lift -= C * vn * nz;
            this.apply(i, qx, qy, qz, nx, ny, nz, -C * vn, 2 * C, h);
          }
        }
      }
      if (!o.floor) continue;
      // Contact at the corners of the far end, and at the near end of the first part.
      const rad = P.thickness / 2;
      const top = this.pos[2] + Math.min(x[X + 2], x[X + 2] + R[r + 6] * P.length) - 0.5 * P.width * Math.abs(R[r + 7]) - rad;
      if (top > 0) continue;
      for (let e = b === 0 ? 0 : 2; e < 4; e++) {
        const along = e < 2 ? 0 : P.length;
        const across = (e % 2 ? 0.5 : -0.5) * P.width;
        const qx = x[X] + R[r] * along + R[r + 1] * across;
        const qy = x[X + 1] + R[r + 3] * along + R[r + 4] * across;
        const qz = x[X + 2] + R[r + 6] * along + R[r + 7] * across - rad;
        const depth = -(this.pos[2] + qz);
        if (depth <= 0) continue;
        const vx = u0 + w1 * qz - w2 * qy;
        const vy = u1 + w2 * qx - w0 * qz;
        const vz = u2 + w0 * qy - w1 * qx;
        const id = 4 * b + e;
        if (this.lifted[id]) continue;
        const N = Math.max(0, kc * depth - cc * vz);
        load[b] += N;
        const K = N > 0 ? cc + h * kc : 0;
        this.apply(i, qx, qy, qz, 0, 0, 1, N, K, h);
        const slip = Math.hypot(vx, vy);
        const C = (o.friction * (this.known[id] ? this.press[id] : N)) / Math.max(this.known[id] ? this.slide[id] : slip, 0.02);
        const m0 = 9 * this.touches++;
        const T = this.touch;
        T[m0] = id, T[m0 + 1] = i, T[m0 + 2] = qx, T[m0 + 3] = qy, T[m0 + 4] = qz, T[m0 + 5] = N, T[m0 + 6] = K, T[m0 + 7] = C, T[m0 + 8] = vz;
        this.apply(i, qx, qy, qz, 1, 0, 0, -C * vx, C, h);
        this.apply(i, qx, qy, qz, 0, 1, 0, -C * vy, C, h);
      }
    }
  }
  // Contact forces depend on the motion at the end of a step, which is not known
  // before the step is solved. So each step is solved, the feet are checked, and
  // the step is solved again if a foot pulled on the ground or held on with more
  // than its friction. Without this check evolution finds gaits that live on the
  // extra grip.
  settled(h) {
    const { touch: T, v, a, o } = this;
    let ok = true;
    for (let t = 0; t < this.touches; t++) {
      const m = 9 * t;
      const id = T[m];
      const s = 6 * T[m + 1];
      const [qx, qy, qz, N, K, C, before] = T.subarray(m + 2, m + 9);
      const w = (k) => v[s + k] + h * a[s + k];
      const vx = w(3) + w(1) * qz - w(2) * qy;
      const vy = w(4) + w(2) * qx - w(0) * qz;
      const vz = w(5) + w(0) * qy - w(1) * qx;
      const press = N - K * (vz - before);
      if (press < 0) {
        this.lifted[id] = 1;
        ok = false;
        continue;
      }
      const slide = Math.hypot(vx, vy);
      if (C * slide > 1.1 * o.friction * press) ok = false;
      // Halfway from the last guess, so that the guesses do not swing.
      this.slide[id] = this.known[id] ? 0.5 * (this.slide[id] + slide) : slide;
      this.press[id] = press;
      this.known[id] = 1;
    }
    return ok;
  }
  step(h) {
    this.known.fill(0), this.lifted.fill(0);
    for (let k = 0; k < 5; k++) {
      this.solve(h);
      if (!this.touches || this.settled(h)) break;
    }
    this.advance(h);
  }
  solve(h) {
    const { links, S, a, c, I, p, U, D, u, q, qd, kp, kd, max, target, torque, n } = this;
    this.forces(h);
    for (let i = n - 1; i > 0; i--) {
      const s = 6 * i;
      const K = 36 * i;
      const l = links[i];
      // Muscle: a pull toward its target, up to its strength. Its force falls as
      // it shortens faster, and is gone at its top speed.
      let t = kp[i] * (target[i] - q[i]);
      let slope = kd[i];
      if (t > max[i]) t = max[i];
      else if (t < -max[i]) t = -max[i];
      else slope += h * kp[i];
      t -= kd[i] * qd[i];
      // Tissue stops a joint a little beyond its range.
      const over = Math.abs(q[i]) - (l.reach + 0.2);
      let stop = 0;
      if (over > 0) {
        const ks = 4 * (max[i] + 0.05);
        stop = -Math.sign(q[i]) * ks * over - 0.1 * ks * qd[i];
        slope += 0.1 * ks + h * ks;
      }
      torque[i] = t;
      let d = h * slope;
      let w = t + stop;
      for (let r = 0; r < 6; r++) {
        let z = 0;
        for (let k = 0; k < 6; k++) z += I[K + 6 * r + k] * S[s + k];
        U[s + r] = z;
        d += S[s + r] * z;
        w -= S[s + r] * p[s + r];
      }
      D[i] = d;
      u[i] = w;
      const P = 6 * l.parent;
      const KP = 36 * l.parent;
      for (let r = 0; r < 6; r++) {
        const g = U[s + r] / d;
        let z = p[s + r] + g * w;
        for (let k = 0; k < 6; k++) {
          const e = I[K + 6 * r + k] - g * U[s + k];
          I[KP + 6 * r + k] += e;
          z += e * c[s + k];
        }
        p[P + r] += z;
      }
    }
    solve6(I, p, a);
    for (let i = 1; i < n; i++) {
      const s = 6 * i;
      const P = 6 * links[i].parent;
      let w = u[i];
      for (let k = 0; k < 6; k++) w -= U[s + k] * (a[P + k] + c[s + k]);
      const dd = (this.qdd[i] = w / D[i]);
      for (let k = 0; k < 6; k++) a[s + k] = a[P + k] + c[s + k] + S[s + k] * dd;
    }
  }
  advance(h) {
    const { a, q, qd, torque, n } = this;
    for (let i = 1; i < n; i++) {
      const dd = this.qdd[i];
      const before = qd[i];
      qd[i] = Math.max(-60, Math.min(60, qd[i] + h * dd));
      const work = torque[i] * 0.5 * (before + qd[i]) * h;
      if (work > 0) this.push += work;
      q[i] += h * qd[i];
    }
    const { vel, pos } = this;
    for (let k = 0; k < 6; k++) vel[k] += h * a[k];
    const dx = h * vel[3];
    const dy = h * vel[4];
    const dz = h * vel[5];
    pos[0] += dx, pos[1] += dy, pos[2] += dz;
    // The common point moved with the first part, so its velocity is read there.
    vel[3] += vel[1] * dz - vel[2] * dy;
    vel[4] += vel[2] * dx - vel[0] * dz;
    vel[5] += vel[0] * dy - vel[1] * dx;
    const [w, X, Y, Z] = this.quat;
    const g = h / 2;
    const [ox, oy, oz] = vel;
    const Q = [w - g * (ox * X + oy * Y + oz * Z), X + g * (ox * w + oy * Z - oz * Y), Y + g * (oy * w + oz * X - ox * Z), Z + g * (oz * w + ox * Y - oy * X)];
    const l = Math.hypot(...Q);
    for (let k = 0; k < 4; k++) this.quat[k] = Q[k] / l;
    this.pose();
  }
  linkOf(part) {
    return this.links.findIndex((l) => l.part === part);
  }
  // Center of mass and its velocity, and energy of motion and height.
  state() {
    const { links, parts, x, R, v, pos, J } = this;
    const c = [0, 0, 0];
    const u = [0, 0, 0];
    const L = [0, 0, 0];
    let E = 0;
    links.forEach((l, i) => {
      if (l.part < 0) return;
      const P = parts[l.part];
      const r = [0, 1, 2].map((k) => x[3 * i + k] + (R[9 * i + 3 * k] * P.length) / 2);
      const w = v.subarray(6 * i, 6 * i + 3);
      const o = v.subarray(6 * i + 3, 6 * i + 6);
      const vc = [o[0] + w[1] * r[2] - w[2] * r[1], o[1] + w[2] * r[0] - w[0] * r[2], o[2] + w[0] * r[1] - w[1] * r[0]];
      const wb = [0, 1, 2].map((k) => R[9 * i + k] * w[0] + R[9 * i + 3 + k] * w[1] + R[9 * i + 6 + k] * w[2]);
      E += 0.5 * P.mass * (vc[0] ** 2 + vc[1] ** 2 + vc[2] ** 2) + 0.5 * wb.reduce((s, z, k) => s + J[l.part][k] * z * z, 0) + P.mass * this.o.gravity * (1 - this.o.medium / DENSITY) * (r[2] + pos[2]);
      const Lw = [0, 1, 2].map((k) => R[9 * i + 3 * k] * J[l.part][0] * wb[0] + R[9 * i + 3 * k + 1] * J[l.part][1] * wb[1] + R[9 * i + 3 * k + 2] * J[l.part][2] * wb[2]);
      const rw = r.map((z, k) => z + pos[k]);
      const cr = [rw[1] * vc[2] - rw[2] * vc[1], rw[2] * vc[0] - rw[0] * vc[2], rw[0] * vc[1] - rw[1] * vc[0]];
      for (let k = 0; k < 3; k++) {
        c[k] += (P.mass * rw[k]) / this.mass;
        u[k] += (P.mass * vc[k]) / this.mass;
        L[k] += Lw[k] + P.mass * cr[k];
      }
    });
    return { center: c, velocity: u, energy: E, spin: L };
  }
}

// Solves I a = -p for the first part, by Gaussian elimination with pivoting.
const M = new Float64Array(42);
function solve6(I, p, a) {
  for (let r = 0; r < 6; r++) {
    for (let k = 0; k < 6; k++) M[7 * r + k] = I[6 * r + k];
    M[7 * r + 6] = -p[r];
  }
  for (let k = 0; k < 6; k++) {
    let b = k;
    for (let r = k + 1; r < 6; r++) if (Math.abs(M[7 * r + k]) > Math.abs(M[7 * b + k])) b = r;
    if (b !== k) for (let j = k; j < 7; j++) [M[7 * k + j], M[7 * b + j]] = [M[7 * b + j], M[7 * k + j]];
    for (let r = k + 1; r < 6; r++) {
      const g = M[7 * r + k] / M[7 * k + k];
      for (let j = k; j < 7; j++) M[7 * r + j] -= g * M[7 * k + j];
    }
  }
  for (let r = 5; r >= 0; r--) {
    let s = M[7 * r + 6];
    for (let k = r + 1; k < 6; k++) s -= M[7 * r + k] * a[k];
    a[r] = s / M[7 * r + r];
  }
}
