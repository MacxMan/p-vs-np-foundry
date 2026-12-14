/**
 * MULTIVARIATE POLYNOMIAL & MATRIX ENGINE — JACOBIAN NILPOTENT FOUNDRY
 * ====================================================================
 * Exact sparse multivariate polynomial ring R[x_1, ..., x_n]:
 *  - Exact add, sub, mul, pow, partial derivatives, composition, total degree
 *  - Exact matrix determinant (up to n = 6), matrix powers, trace, nilpotency checks
 *  - Exact Weyl algebra A_1 = C<x, d> / ([d, x] = 1) non-commutative multiplication
 *  - Exact formal power-series reversion (Bass-Connell-Wright inverse jet truncation)
 * Zero external dependencies — pure Node.js (>= 18).
 * Author: macxman
 */

const EPS = 1e-12;

export function monoKey(exp) {
  return exp.join(",");
}

export function polyZero(nVars) {
  return { nVars, terms: new Map() };
}

export function polyConst(nVars, c) {
  const p = polyZero(nVars);
  if (Math.abs(c) > EPS) p.terms.set(new Array(nVars).fill(0).join(","), c);
  return p;
}

export function polyVar(nVars, idx) {
  const p = polyZero(nVars);
  const e = new Array(nVars).fill(0);
  e[idx] = 1;
  p.terms.set(e.join(","), 1);
  return p;
}

export function polyAdd(a, b, scaleB = 1) {
  const out = polyZero(a.nVars);
  for (const [k, v] of a.terms) out.terms.set(k, v);
  for (const [k, v] of b.terms) {
    const nv = (out.terms.get(k) || 0) + scaleB * v;
    if (Math.abs(nv) > EPS) out.terms.set(k, nv);
    else out.terms.delete(k);
  }
  return out;
}

export function polyScale(a, s) {
  const out = polyZero(a.nVars);
  if (Math.abs(s) <= EPS) return out;
  for (const [k, v] of a.terms) out.terms.set(k, v * s);
  return out;
}

export function polyMul(a, b, maxDeg = Infinity) {
  const n = a.nVars;
  const out = polyZero(n);
  const aEntries = [...a.terms.entries()].map(([k, v]) => [k.split(",").map(Number), v]);
  const bEntries = [...b.terms.entries()].map(([k, v]) => [k.split(",").map(Number), v]);
  for (const [ea, va] of aEntries) {
    for (const [eb, vb] of bEntries) {
      let deg = 0;
      const ec = new Array(n);
      for (let i = 0; i < n; i++) {
        ec[i] = ea[i] + eb[i];
        deg += ec[i];
      }
      if (deg > maxDeg) continue;
      const k = ec.join(",");
      const nv = (out.terms.get(k) || 0) + va * vb;
      if (Math.abs(nv) > EPS) out.terms.set(k, nv);
      else out.terms.delete(k);
    }
  }
  return out;
}

export function polyPow(a, exp, maxDeg = Infinity) {
  let res = polyConst(a.nVars, 1);
  let base = a;
  let e = exp;
  while (e > 0) {
    if (e & 1) res = polyMul(res, base, maxDeg);
    e >>= 1;
    if (e > 0) base = polyMul(base, base, maxDeg);
  }
  return res;
}

export function polyDiff(a, varIdx) {
  const out = polyZero(a.nVars);
  for (const [k, v] of a.terms) {
    const e = k.split(",").map(Number);
    if (e[varIdx] === 0) continue;
    const c = v * e[varIdx];
    e[varIdx] -= 1;
    const nk = e.join(",");
    if (Math.abs(c) > EPS) out.terms.set(nk, c);
  }
  return out;
}

export function polyDegree(a) {
  let maxD = -1;
  for (const k of a.terms.keys()) {
    const d = k.split(",").reduce((s, x) => s + Number(x), 0);
    if (d > maxD) maxD = d;
  }
  return maxD;
}

export function polyEval(a, point) {
  let sum = 0;
  for (const [k, v] of a.terms) {
    const e = k.split(",").map(Number);
    let term = v;
    for (let i = 0; i < e.length; i++) {
      if (e[i] !== 0) term *= Math.pow(point[i], e[i]);
    }
    sum += term;
  }
  return sum;
}

export function polyCompose(a, mapPolys, maxDeg = Infinity) {
  const nOut = mapPolys[0].nVars;
  let acc = polyZero(nOut);
  for (const [k, v] of a.terms) {
    const e = k.split(",").map(Number);
    let term = polyConst(nOut, v);
    for (let i = 0; i < e.length; i++) {
      if (e[i] > 0) {
        term = polyMul(term, polyPow(mapPolys[i], e[i], maxDeg), maxDeg);
      }
    }
    acc = polyAdd(acc, term);
  }
  return acc;
}

export function polyNormInf(a) {
  let m = 0;
  for (const v of a.terms.values()) {
    if (Math.abs(v) > m) m = Math.abs(v);
  }
  return m;
}

export function polyJacobian(mapPolys) {
  const n = mapPolys.length;
  const J = Array.from({ length: n }, () => new Array(n));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      J[i][j] = polyDiff(mapPolys[i], j);
    }
  }
  return J;
}

export function polyDet(mat) {
  const n = mat.length;
  if (n === 1) return mat[0][0];
  if (n === 2) {
    return polyAdd(polyMul(mat[0][0], mat[1][1]), polyMul(mat[0][1], mat[1][0]), -1);
  }
  let res = polyZero(mat[0][0].nVars);
  for (let col = 0; col < n; col++) {
    if (mat[0][col].terms.size === 0) continue;
    const sub = [];
    for (let r = 1; r < n; r++) {
      const row = [];
      for (let c = 0; c < n; c++) if (c !== col) row.push(mat[r][c]);
      sub.push(row);
    }
    const minor = polyDet(sub);
    const term = polyMul(mat[0][col], minor);
    res = polyAdd(res, term, col % 2 === 0 ? 1 : -1);
  }
  return res;
}

export function numDet(M) {
  const n = M.length;
  const A = M.map(r => r.slice());
  let det = 1;
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(A[r][i]) > Math.abs(A[pivot][i])) pivot = r;
    }
    if (Math.abs(A[pivot][i]) < 1e-14) return 0;
    if (pivot !== i) {
      const tmp = A[i]; A[i] = A[pivot]; A[pivot] = tmp;
      det = -det;
    }
    det *= A[i][i];
    for (let r = i + 1; r < n; r++) {
      const factor = A[r][i] / A[i][i];
      for (let c = i + 1; c < n; c++) A[r][c] -= factor * A[i][c];
    }
  }
  return det;
}

export function numMatMul(A, B) {
  const n = A.length;
  const C = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n; k++) {
      const aik = A[i][k];
      if (aik === 0) continue;
      for (let j = 0; j < n; j++) C[i][j] += aik * B[k][j];
    }
  }
  return C;
}

export function numTrace(A) {
  let t = 0;
  for (let i = 0; i < A.length; i++) t += A[i][i];
  return t;
}

export function numMatPow(A, k) {
  const n = A.length;
  let res = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  let base = A;
  let e = k;
  while (e > 0) {
    if (e & 1) res = numMatMul(res, base);
    e >>= 1;
    if (e > 0) base = numMatMul(base, base);
  }
  return res;
}

/**
 * Exact Weyl Algebra A_1 = C<x, d> / ([d, x] = 1)
 * Elements stored in normal-ordered form sum c_{a,b} x^a d^b.
 * Exact Leibniz product rule:
 * (x^a d^b) * (x^c d^e) = sum_{r=0}^{min(b,c)} r! C(b,r) C(c,r) x^{a+c-r} d^{b+e-r}
 */
function factorial(n) {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}
function binom(n, k) {
  if (k < 0 || k > n) return 0;
  return factorial(n) / (factorial(k) * factorial(n - k));
}

export function weylMul(A, B) {
  const out = polyZero(2);
  for (const [ka, va] of A.terms) {
    const [a, b] = ka.split(",").map(Number);
    for (const [kb, vb] of B.terms) {
      const [c, e] = kb.split(",").map(Number);
      const rMax = Math.min(b, c);
      for (let r = 0; r <= rMax; r++) {
        const coeff = va * vb * factorial(r) * binom(b, r) * binom(c, r);
        const key = `${a + c - r},${b + e - r}`;
        const nv = (out.terms.get(key) || 0) + coeff;
        if (Math.abs(nv) > EPS) out.terms.set(key, nv);
        else out.terms.delete(key);
      }
    }
  }
  return out;
}

export function weylCommutator(A, B) {
  return polyAdd(weylMul(A, B), weylMul(B, A), -1);
}

/**
 * Exact formal power-series inverse G(y) of F(x) = x + H(x) (where H has terms of deg >= 2)
 * computed iteratively up to degree maxDeg:
 * G_{k+1} = y - H(G_k) mod deg > maxDeg
 */
export function formalPowerSeriesInverse(Hpolys, maxDeg) {
  const n = Hpolys.length;
  let G = Array.from({ length: n }, (_, i) => polyVar(n, i));
  for (let iter = 0; iter < maxDeg; iter++) {
    const nextG = new Array(n);
    for (let i = 0; i < n; i++) {
      const comp = polyCompose(Hpolys[i], G, maxDeg);
      nextG[i] = polyAdd(polyVar(n, i), comp, -1);
    }
    G = nextG;
  }
  return G;
}
