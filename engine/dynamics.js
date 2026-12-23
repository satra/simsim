// Dynamical systems measurements on connection matrices.

// Eigenvalues of a real n x n matrix (row major): Hessenberg reduction followed
// by the shifted QR algorithm. Returns [[re, im], ...].
export function eigenvalues(A, n) {
  const a = [];
  for (let i = 0; i < n; i++) a.push(Array.from(A.slice(i * n, i * n + n)));
  // Reduction to upper Hessenberg form by elimination.
  for (let m = 1; m < n - 1; m++) {
    let x = 0;
    let p = m;
    for (let j = m; j < n; j++) {
      if (Math.abs(a[j][m - 1]) > Math.abs(x)) {
        x = a[j][m - 1];
        p = j;
      }
    }
    if (p !== m) {
      for (let j = m - 1; j < n; j++) [a[p][j], a[m][j]] = [a[m][j], a[p][j]];
      for (let j = 0; j < n; j++) [a[j][p], a[j][m]] = [a[j][m], a[j][p]];
    }
    if (x !== 0) {
      for (let i = m + 1; i < n; i++) {
        let y = a[i][m - 1];
        if (y === 0) continue;
        y /= x;
        a[i][m - 1] = 0;
        for (let j = m; j < n; j++) a[i][j] -= y * a[m][j];
        for (let j = 0; j < n; j++) a[j][m] += y * a[j][i];
      }
    }
  }
  for (let i = 2; i < n; i++) for (let j = 0; j < i - 1; j++) a[i][j] = 0;
  const out = [];
  let anorm = 0;
  for (let i = 0; i < n; i++) for (let j = Math.max(i - 1, 0); j < n; j++) anorm += Math.abs(a[i][j]);
  let nn = n - 1;
  let t = 0;
  while (nn >= 0) {
    let its = 0;
    let l;
    do {
      for (l = nn; l >= 1; l--) {
        let s = Math.abs(a[l - 1][l - 1]) + Math.abs(a[l][l]);
        if (s === 0) s = anorm;
        if (Math.abs(a[l][l - 1]) <= 1e-14 * s) {
          a[l][l - 1] = 0;
          break;
        }
      }
      if (l < 0) l = 0;
      let x = a[nn][nn];
      if (l === nn) {
        out.push([x + t, 0]);
        nn--;
      } else {
        let y = a[nn - 1][nn - 1];
        let w = a[nn][nn - 1] * a[nn - 1][nn];
        if (l === nn - 1) {
          const p = 0.5 * (y - x);
          const q = p * p + w;
          const z = Math.sqrt(Math.abs(q));
          x += t;
          if (q >= 0) {
            const zz = p + (p >= 0 ? z : -z);
            out.push([x + zz, 0]);
            out.push([zz !== 0 ? x - w / zz : x + zz, 0]);
          } else {
            out.push([x + p, z]);
            out.push([x + p, -z]);
          }
          nn -= 2;
        } else {
          if (its === 60) throw new Error("QR did not converge");
          if (its === 10 || its === 20 || its === 40) {
            t += x;
            for (let i = 0; i <= nn; i++) a[i][i] -= x;
            const s = Math.abs(a[nn][nn - 1]) + Math.abs(a[nn - 1][nn - 2]);
            y = x = 0.75 * s;
            w = -0.4375 * s * s;
          }
          ++its;
          let p;
          let q;
          let r;
          let m;
          for (m = nn - 2; m >= l; m--) {
            const z = a[m][m];
            const rr = x - z;
            const ss = y - z;
            p = (rr * ss - w) / a[m + 1][m] + a[m][m + 1];
            q = a[m + 1][m + 1] - z - rr - ss;
            r = a[m + 2][m + 1];
            const s = Math.abs(p) + Math.abs(q) + Math.abs(r);
            p /= s;
            q /= s;
            r /= s;
            if (m === l) break;
            const u = Math.abs(a[m][m - 1]) * (Math.abs(q) + Math.abs(r));
            const v = Math.abs(p) * (Math.abs(a[m - 1][m - 1]) + Math.abs(z) + Math.abs(a[m + 1][m + 1]));
            if (u <= 1e-15 * v) break;
          }
          for (let i = m + 2; i <= nn; i++) {
            a[i][i - 2] = 0;
            if (i !== m + 2) a[i][i - 3] = 0;
          }
          for (let k = m; k <= nn - 1; k++) {
            if (k !== m) {
              p = a[k][k - 1];
              q = a[k + 1][k - 1];
              r = k !== nn - 1 ? a[k + 2][k - 1] : 0;
              x = Math.abs(p) + Math.abs(q) + Math.abs(r);
              if (x !== 0) {
                p /= x;
                q /= x;
                r /= x;
              }
            }
            const s = (p >= 0 ? 1 : -1) * Math.sqrt(p * p + q * q + r * r);
            if (s !== 0) {
              if (k === m) {
                if (l !== m) a[k][k - 1] = -a[k][k - 1];
              } else a[k][k - 1] = -s * x;
              p += s;
              x = p / s;
              y = q / s;
              const z = r / s;
              q /= p;
              r /= p;
              for (let j = k; j <= nn; j++) {
                let pp = a[k][j] + q * a[k + 1][j];
                if (k !== nn - 1) {
                  pp += r * a[k + 2][j];
                  a[k + 2][j] -= pp * z;
                }
                a[k + 1][j] -= pp * y;
                a[k][j] -= pp * x;
              }
              const mmin = nn < k + 3 ? nn : k + 3;
              for (let i = l; i <= mmin; i++) {
                let pp = x * a[i][k] + y * a[i][k + 1];
                if (k !== nn - 1) {
                  pp += z * a[i][k + 2];
                  a[i][k + 2] -= pp * r;
                }
                a[i][k + 1] -= pp * q;
                a[i][k] -= pp;
              }
            }
          }
        }
      }
    } while (nn >= 0 && l < nn - 1);
  }
  return out;
}

export function spectralRadius(A, n) {
  let r = 0;
  for (const [re, im] of eigenvalues(A, n)) r = Math.max(r, Math.hypot(re, im));
  return r;
}

// dx/dt = -x + W tanh(x), Euler steps.
function rateStep(W, n, x, y, dt) {
  for (let j = 0; j < n; j++) y[j] = Math.tanh(x[j]);
  for (let i = 0; i < n; i++) {
    let u = 0;
    const o = i * n;
    for (let j = 0; j < n; j++) u += W[o + j] * y[j];
    x[i] += dt * (u - x[i]);
  }
}

// Largest Lyapunov exponent of the autonomous rate network, from the growth of
// a small separation that is rescaled every step.
export function lyapunov(W, n, rng, { dt = 0.1, burn = 1000, steps = 4000, eps = 1e-7 } = {}) {
  const x = Float64Array.from({ length: n }, () => rng.normal());
  const y = new Float64Array(n);
  for (let t = 0; t < burn; t++) rateStep(W, n, x, y, dt);
  const v = Float64Array.from(x);
  let d = 0;
  for (let i = 0; i < n; i++) {
    const e = rng.normal();
    v[i] = e;
    d += e * e;
  }
  d = Math.sqrt(d);
  for (let i = 0; i < n; i++) v[i] = x[i] + (eps * v[i]) / d;
  let sum = 0;
  for (let t = 0; t < steps; t++) {
    rateStep(W, n, x, y, dt);
    rateStep(W, n, v, y, dt);
    let s = 0;
    for (let i = 0; i < n; i++) s += (v[i] - x[i]) ** 2;
    s = Math.sqrt(s) || 1e-300;
    sum += Math.log(s / eps);
    for (let i = 0; i < n; i++) v[i] = x[i] + ((v[i] - x[i]) * eps) / s;
  }
  return sum / (steps * dt);
}

// Linear memory capacity: how many past inputs can be read out linearly from
// the state of the driven network (sum of squared correlations over delays).
export function memoryCapacity(W, n, rng, { maxDelay = 40, train = 1200, burn = 200, input = 0.3 } = {}) {
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const b = Float64Array.from({ length: n }, () => rng.normal());
  const T = burn + train;
  const s = Float64Array.from({ length: T }, () => rng.uniform(-1, 1));
  const X = new Float64Array(train * n);
  for (let t = 0; t < T; t++) {
    for (let i = 0; i < n; i++) {
      let u = input * b[i] * s[t];
      const o = i * n;
      for (let j = 0; j < n; j++) u += W[o + j] * y[j];
      x[i] = u;
    }
    for (let i = 0; i < n; i++) y[i] = Math.tanh(x[i]);
    if (t >= burn) X.set(y, (t - burn) * n);
  }
  // Ridge regression through a Cholesky factor of X'X.
  const C = new Float64Array(n * n);
  for (let t = 0; t < train; t++) {
    for (let i = 0; i < n; i++) {
      const v = X[t * n + i];
      for (let j = 0; j <= i; j++) C[i * n + j] += v * X[t * n + j];
    }
  }
  for (let i = 0; i < n; i++) C[i * n + i] += 1e-6 * train;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let v = C[i * n + j];
      for (let k = 0; k < j; k++) v -= C[i * n + k] * C[j * n + k];
      C[i * n + j] = i === j ? Math.sqrt(v) : v / C[j * n + j];
    }
  }
  let total = 0;
  for (let d = 1; d <= maxDelay; d++) {
    const c = new Float64Array(n);
    let ss = 0;
    for (let t = 0; t < train; t++) {
      const target = s[burn + t - d];
      ss += target * target;
      for (let i = 0; i < n; i++) c[i] += X[t * n + i] * target;
    }
    let fit = 0;
    for (let i = 0; i < n; i++) {
      let v = c[i];
      for (let k = 0; k < i; k++) v -= C[i * n + k] * c[k];
      c[i] = v / C[i * n + i];
      fit += c[i] * c[i];
    }
    // Remove the fit expected by chance from n regressors.
    total += Math.max(0, fit / ss - n / train);
  }
  return total;
}

// Matrix families with entries scaled so that the spectral radius of the
// infinite random case is g.
export const FAMILIES = {
  dense: "Random, all connected",
  sparse: "Random, 10% connected",
  dale: "Excitatory and inhibitory cells",
  symmetric: "Symmetric",
  modular: "Four modules",
  ring: "Local ring with shortcuts",
};

export function randomMatrix(family, n, g, rng) {
  const W = new Float64Array(n * n);
  if (family === "dense") {
    for (let k = 0; k < n * n; k++) W[k] = (g / Math.sqrt(n)) * rng.normal();
  } else if (family === "sparse") {
    const p = 0.1;
    for (let k = 0; k < n * n; k++) if (rng.uniform() < p) W[k] = (g / Math.sqrt(n * p)) * rng.normal();
  } else if (family === "dale") {
    // 80% excitatory cells, inhibition four times stronger, balanced rows.
    const s = g / Math.sqrt(n);
    for (let i = 0; i < n; i++) {
      let mean = 0;
      for (let j = 0; j < n; j++) {
        const m = Math.abs(rng.normal());
        W[i * n + j] = j < 0.8 * n ? s * 0.8 * m : -s * 3.2 * m;
        mean += W[i * n + j];
      }
    }
    // Rescale to the same mean square entry as the dense family.
    let ms = 0;
    for (const v of W) ms += v * v;
    const k = g / Math.sqrt(ms / n);
    for (let q = 0; q < W.length; q++) W[q] *= k;
  } else if (family === "symmetric") {
    // Semicircle law: radius 2 s sqrt(n), so s = g / (2 sqrt n).
    for (let i = 0; i < n; i++)
      for (let j = 0; j <= i; j++) W[i * n + j] = W[j * n + i] = (g / (2 * Math.sqrt(n))) * rng.normal();
  } else if (family === "modular") {
    const pin = 0.34;
    const pout = 0.02;
    const c = (n / 4) * pin + ((3 * n) / 4) * pout;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const p = Math.floor((4 * i) / n) === Math.floor((4 * j) / n) ? pin : pout;
        if (rng.uniform() < p) W[i * n + j] = (g / Math.sqrt(c)) * rng.normal();
      }
  } else if (family === "ring") {
    const k = Math.max(2, Math.round(n * 0.1));
    for (let i = 0; i < n; i++)
      for (let q = 1; q <= k; q++) {
        let j = (i + (q % 2 ? 1 : -1) * Math.ceil(q / 2) + n) % n;
        if (rng.uniform() < 0.1) j = rng.int(n);
        W[i * n + j] = (g / Math.sqrt(k)) * rng.normal();
      }
  } else throw new Error("unknown family " + family);
  return W;
}
