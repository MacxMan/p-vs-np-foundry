/**
 * EXACT LINEAR ALGEBRA, WALSH-HADAMARD FOURIER TRANSFORM, GF(2) RANK,
 * SYMMETRIC JACOBI EIGENSOLVER, AND FROZEN STATISTICAL REFEREE HARNESS.
 *
 * Zero external dependencies — pure Node.js (>= 18).
 * Author: macxman
 */

import crypto from "node:crypto";

// ============================================================================
// DETERMINISTIC PRNG (Mulberry32 + Box-Muller)
// ============================================================================

export function makeRNG(seed = 2026) {
  let a = seed >>> 0;
  function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function randInt(n) {
    return Math.floor(rand() * n);
  }
  function randn() {
    const u1 = Math.max(1e-15, rand());
    const u2 = rand();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }
  return { rand, randInt, randn };
}

// ============================================================================
// BITWISE PARITY, WALSH-HADAMARD TRANSFORM & GF(2) GAUSSIAN ELIMINATION
// ============================================================================

export function popcount32(x) {
  let v = x >>> 0;
  v = v - ((v >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

export function dotMod2(a, b) {
  return popcount32((a & b) >>> 0) & 1;
}

/**
 * Exact normalized Walsh-Hadamard transform of f: {0,1}^n -> R:
 *   fHat(S) = (1 / 2^n) * sum_{x in {0,1}^n} f(x) (-1)^{x . S}.
 */
export function walshHadamardTransform(values) {
  const N = values.length;
  if ((N & (N - 1)) !== 0 || N === 0) {
    throw new Error("walshHadamardTransform requires power-of-2 length");
  }
  const out = Float64Array.from(values);
  for (let len = 1; len < N; len <<= 1) {
    const step = len << 1;
    for (let i = 0; i < N; i += step) {
      for (let j = 0; j < len; j++) {
        const u = out[i + j];
        const v = out[i + j + len];
        out[i + j] = u + v;
        out[i + j + len] = u - v;
      }
    }
  }
  const invN = 1 / N;
  for (let i = 0; i < N; i++) out[i] *= invN;
  return out;
}

/**
 * Exact GF(2) Gaussian elimination on bitmask rows (nBits <= 30).
 * Returns rank, reduced row echelon basis, and a non-zero kernel vector if rank === nBits - 1.
 */
export function gf2RowReduce(rows, nBits) {
  const basis = new Int32Array(nBits); // basis[col] has pivot at bit col (MSB-first or LSB-first)
  let rank = 0;
  for (let r of rows) {
    let v = r >>> 0;
    for (let b = nBits - 1; b >= 0; b--) {
      if (((v >>> b) & 1) === 0) continue;
      if (basis[b] !== 0) {
        v ^= basis[b];
      } else {
        basis[b] = v;
        rank++;
        break;
      }
    }
  }
  // Back-substitute to RREF so each pivot bit appears only in its own basis row
  for (let b = 0; b < nBits; b++) {
    if (basis[b] === 0) continue;
    for (let hi = b + 1; hi < nBits; hi++) {
      if (basis[hi] !== 0 && ((basis[hi] >>> b) & 1) === 1) {
        basis[hi] ^= basis[b];
      }
    }
  }
  // Find kernel basis vectors (free columns)
  const kernel = [];
  for (let free = 0; free < nBits; free++) {
    if (basis[free] !== 0) continue;
    let vec = 1 << free;
    for (let piv = 0; piv < nBits; piv++) {
      if (basis[piv] !== 0 && ((basis[piv] >>> free) & 1) === 1) {
        vec |= 1 << piv;
      }
    }
    kernel.push(vec);
  }
  return { rank, basis, kernel };
}

/**
 * Exact GF(2) dense linear solver A x = b for arbitrary m x n binary matrices (n unlimited!).
 * Each row is a Uint8Array of length n; rhs is Uint8Array of length m.
 */
export function solveGF2LinearSystem(rows, rhs, nVars) {
  const m = rows.length;
  const mat = rows.map((r, i) => {
    const copy = new Uint8Array(nVars + 1);
    copy.set(r);
    copy[nVars] = rhs[i] & 1;
    return copy;
  });

  const pivotColForRow = new Int32Array(m).fill(-1);
  let row = 0;
  for (let col = 0; col < nVars && row < m; col++) {
    let sel = -1;
    for (let r = row; r < m; r++) {
      if (mat[r][col] === 1) {
        sel = r;
        break;
      }
    }
    if (sel === -1) continue;
    if (sel !== row) {
      const tmp = mat[row];
      mat[row] = mat[sel];
      mat[sel] = tmp;
    }
    pivotColForRow[row] = col;
    for (let r = 0; r < m; r++) {
      if (r !== row && mat[r][col] === 1) {
        const mr = mat[r];
        const mp = mat[row];
        for (let c = col; c <= nVars; c++) mr[c] ^= mp[c];
      }
    }
    row++;
  }

  for (let r = row; r < m; r++) {
    if (mat[r][nVars] === 1) {
      return { solvable: false, rank: row, solution: null };
    }
  }
  const sol = new Uint8Array(nVars);
  for (let r = 0; r < row; r++) {
    sol[pivotColForRow[r]] = mat[r][nVars];
  }
  return { solvable: true, rank: row, solution: sol };
}

// ============================================================================
// EXACT SYMMETRIC JACOBI EIGENSOLVER
// ============================================================================

export function jacobiSymmetricEigensystem(AInput, maxSweeps = 120) {
  const n = AInput.length;
  const A = Array.from({ length: n }, (_, i) => Float64Array.from(AInput[i]));
  const V = Array.from({ length: n }, (_, i) => {
    const v = new Float64Array(n);
    v[i] = 1;
    return v;
  });

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let maxOff = 0;
    for (let p = 0; p < n - 1; p++) {
      const Ap = A[p];
      for (let q = p + 1; q < n; q++) {
        const a = Math.abs(Ap[q]);
        if (a > maxOff) maxOff = a;
      }
    }
    if (maxOff < 1e-13) break;

    const thresh = sweep < 3 ? (0.2 * maxOff) / (n * n) : 0;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = A[p][q];
        if (Math.abs(apq) <= thresh || Math.abs(apq) < 1e-15) continue;
        const app = A[p][p];
        const aqq = A[q][q];
        const tau = (aqq - app) / (2 * apq);
        const t = tau >= 0 ? 1 / (tau + Math.hypot(1, tau)) : -1 / (-tau + Math.hypot(1, tau));
        const c = 1 / Math.hypot(1, t);
        const s = t * c;

        A[p][p] = app - t * apq;
        A[q][q] = aqq + t * apq;
        A[p][q] = 0;
        A[q][p] = 0;

        for (let r = 0; r < n; r++) {
          if (r === p || r === q) continue;
          const arp = A[r][p];
          const arq = A[r][q];
          A[r][p] = c * arp - s * arq;
          A[p][r] = A[r][p];
          A[r][q] = s * arp + c * arq;
          A[q][r] = A[r][q];
        }
        for (let r = 0; r < n; r++) {
          const vrp = V[r][p];
          const vrq = V[r][q];
          V[r][p] = c * vrp - s * vrq;
          V[r][q] = s * vrp + c * vrq;
        }
      }
    }
  }

  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => A[i][i] - A[j][j]);
  const eigenvalues = new Float64Array(n);
  const eigenvectors = [];
  for (let k = 0; k < n; k++) {
    const idx = order[k];
    eigenvalues[k] = A[idx][idx];
    const vec = new Float64Array(n);
    for (let r = 0; r < n; r++) vec[r] = V[r][idx];
    eigenvectors.push(vec);
  }

  // Exact residual check on lowest 2 eigenpairs (fast O(n^2))
  let maxResidual = 0;
  const checkCount = Math.min(n, 4);
  for (let k = 0; k < checkCount; k++) {
    const lam = eigenvalues[k];
    const v = eigenvectors[k];
    let r2 = 0;
    for (let i = 0; i < n; i++) {
      let s = 0;
      const Ai = AInput[i];
      for (let j = 0; j < n; j++) s += Ai[j] * v[j];
      const d = s - lam * v[i];
      r2 += d * d;
    }
    const res = Math.sqrt(r2);
    if (res > maxResidual) maxResidual = res;
  }

  return { eigenvalues, eigenvectors, maxResidual };
}

// ============================================================================
// FROZEN STATISTICAL REFEREE HARNESS (Bootstrap SE + Permutation p + SHA-256)
// ============================================================================

export function computeAUC(scores, labels) {
  const pairs = Array.from(scores, (s, i) => ({ s, y: labels[i] }));
  pairs.sort((a, b) => a.s - b.s);
  let pos = 0;
  let neg = 0;
  for (const p of pairs) if (p.y === 1) pos++; else neg++;
  if (pos === 0 || neg === 0) return 0.5;
  let rankSum = 0;
  let i = 0;
  while (i < pairs.length) {
    let j = i;
    while (j + 1 < pairs.length && pairs[j + 1].s === pairs[i].s) j++;
    const avgRank = 0.5 * (i + j) + 1;
    for (let k = i; k <= j; k++) if (pairs[k].y === 1) rankSum += avgRank;
    i = j + 1;
  }
  return (rankSum - (pos * (pos + 1)) / 2) / (pos * neg);
}

export function evaluatePredictor(scores, labels, seed = 9001, nBoot = 2000, nPerm = 1500) {
  const rng = makeRNG(seed);
  const n = scores.length;
  const auc = computeAUC(scores, labels);

  let sumB = 0;
  let sumB2 = 0;
  const bs = new Float64Array(n);
  const by = new Uint8Array(n);
  for (let b = 0; b < nBoot; b++) {
    for (let i = 0; i < n; i++) {
      const idx = Math.floor(rng.rand() * n);
      bs[i] = scores[idx];
      by[i] = labels[idx];
    }
    const v = computeAUC(bs, by);
    sumB += v;
    sumB2 += v * v;
  }
  const meanB = sumB / nBoot;
  const se = Math.sqrt(Math.max(1e-12, sumB2 / nBoot - meanB * meanB));
  const zVsNull = Number(((auc - 0.5) / se).toFixed(2));

  const permY = Uint8Array.from(labels);
  let extreme = 0;
  const obsDist = Math.abs(auc - 0.5);
  for (let p = 0; p < nPerm; p++) {
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng.rand() * (i + 1));
      const tmp = permY[i];
      permY[i] = permY[j];
      permY[j] = tmp;
    }
    if (Math.abs(computeAUC(scores, permY) - 0.5) >= obsDist - 1e-12) extreme++;
  }
  const pVal = Number(((extreme + 1) / (nPerm + 1)).toFixed(4));
  return { auc: Number(auc.toFixed(4)), se: Number(se.toFixed(4)), zVsNull, pVal };
}

/**
 * Two-sided effective AUC = max(auc, 1 - auc) >= 0.5.
 * Ensures an inverted baseline (e.g., AUC = 0.0000) is recognized as a 100%-separating
 * classifier rather than artificially inflating (primaryAUC - baselineAUC).
 */
export function effectiveBaselineAUC(auc) {
  return Number(Math.max(auc, 1 - auc).toFixed(4));
}

export const REFEREE_CONFIG = Object.freeze({
  suite: "complexity-barriers-foundry-v1",
  minMarginOverBaseline: 0.15,
  maxPVal: 0.005,
  maxExactResidual: 1e-10,
  nBoot: 2000,
  nPerm: 1500
});

export const REFEREE_HASH = crypto
  .createHash("sha256")
  .update(JSON.stringify(REFEREE_CONFIG))
  .digest("hex")
  .slice(0, 16);
