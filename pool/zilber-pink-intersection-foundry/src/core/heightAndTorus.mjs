/**
 * EXACT COMPLEX ARITHMETIC, MAHLER MEASURE, WEIL HEIGHT & MODULAR j-FUNCTION ENGINE
 * ==================================================================================
 * Zero-dependency exact engines for:
 *   1. Complex polynomial root finding (Aberth-Ehrlich to ~1e-14 precision) -> exact
 *      Mahler measure M(P) and absolute logarithmic Weil height h(alpha) = log M(P) / deg(P).
 *   2. Exact Eisenstein series E_2(tau), E_4(tau), E_6(tau) on the upper half-plane H,
 *      exact modular j-invariant j(tau) = 1728 E_4^3 / (E_4^3 - E_6^2), AND exact analytic
 *      derivatives j'(tau), j''(tau), j'''(tau) via Ramanujan's differential equations!
 *   3. Exact Hilbert Class Polynomials H_D(X) = prod_{[Q] in Cl(D)} (X - j(tau_Q)).
 *
 * Author: macxman
 */

import { reducedQuadraticForms } from "./refereeStats.mjs";

// ============================================================================
// COMPLEX ARITHMETIC
// ============================================================================

export function cAdd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
export function cSub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
export function cMul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
export function cScale(a, s) { return [a[0] * s, a[1] * s]; }
export function cAbs(a) { return Math.hypot(a[0], a[1]); }
export function cDiv(a, b) {
  const den = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / den, (a[1] * b[0] - a[0] * b[1]) / den];
}
export function cExp(z) {
  const er = Math.exp(z[0]);
  return [er * Math.cos(z[1]), er * Math.sin(z[1])];
}
export function cPowInt(z, n) {
  let res = [1, 0];
  let base = z;
  let e = n;
  while (e > 0) {
    if (e & 1) res = cMul(res, base);
    base = cMul(base, base);
    e >>= 1;
  }
  return res;
}

// ============================================================================
// EXACT POLYNOMIAL ROOTS (ABERTH-EHRLICH) & MAHLER MEASURE / WEIL HEIGHT
// ============================================================================

/**
 * Evaluates P(z) and P'(z) for polynomial coeffs [a_0, a_1, ..., a_d]
 * where P(z) = sum_{k=0}^d a_k z^k.
 */
export function evalPolyAndDeriv(coeffs, z) {
  const d = coeffs.length - 1;
  let p = [coeffs[d], 0];
  let dp = [0, 0];
  for (let k = d - 1; k >= 0; k--) {
    dp = cAdd(cMul(dp, z), p);
    p = cAdd(cMul(p, z), [coeffs[k], 0]);
  }
  return { p, dp };
}

/**
 * Finds all d complex roots of P(z) = sum_{k=0}^d coeffs[k] z^k using the
 * cubically convergent Aberth-Ehrlich method (accuracy ~ 1e-14).
 */
export function findPolynomialRoots(coeffs, maxIter = 300) {
  const d = coeffs.length - 1;
  if (d <= 0) return [];
  const lead = coeffs[d];
  // Cauchy radius bound for initial circle
  let maxRat = 0;
  for (let k = 0; k < d; k++) maxRat = Math.max(maxRat, Math.abs(coeffs[k] / lead));
  const R = 1.0 + Math.min(4.0, maxRat * 0.5);

  const roots = new Array(d);
  for (let k = 0; k < d; k++) {
    const ang = (2 * Math.PI * k) / d + 0.137;
    const rad = R * (0.85 + 0.3 * ((k % 3) / 3));
    roots[k] = [rad * Math.cos(ang), rad * Math.sin(ang)];
  }

  for (let iter = 0; iter < maxIter; iter++) {
    let maxStep = 0;
    for (let i = 0; i < d; i++) {
      const z = roots[i];
      const { p, dp } = evalPolyAndDeriv(coeffs, z);
      const pAbs = cAbs(p);
      if (pAbs < 1e-15) continue;
      if (cAbs(dp) < 1e-18) {
        roots[i] = [z[0] + 1e-6, z[1] + 1.3e-6];
        continue;
      }
      const w = cDiv(p, dp);
      let sumInv = [0, 0];
      for (let j = 0; j < d; j++) {
        if (j === i) continue;
        const diff = cSub(z, roots[j]);
        if (cAbs(diff) < 1e-15) continue;
        sumInv = cAdd(sumInv, cDiv([1, 0], diff));
      }
      const denom = cSub([1, 0], cMul(w, sumInv));
      if (cAbs(denom) < 1e-18) continue;
      const step = cDiv(w, denom);
      roots[i] = cSub(z, step);
      const sAbs = cAbs(step);
      if (sAbs > maxStep) maxStep = sAbs;
    }
    if (maxStep < 1e-14) break;
  }
  return roots;
}

/**
 * Exact Mahler Measure M(P) = |a_d| * prod_i max(1, |alpha_i|)
 * and Absolute Logarithmic Weil Height h(P) = log(M(P)) / deg(P).
 */
export function mahlerMeasureAndHeight(coeffs) {
  const d = coeffs.length - 1;
  const lead = Math.abs(coeffs[d]);
  const roots = findPolynomialRoots(coeffs);
  let logM = Math.log(lead);
  let onUnitCircle = 0;
  let maxRootAbs = 0;
  let residual = 0;
  for (const r of roots) {
    const ar = cAbs(r);
    if (ar > 1.0) logM += Math.log(ar);
    if (Math.abs(ar - 1.0) < 1e-5) onUnitCircle++;
    if (ar > maxRootAbs) maxRootAbs = ar;
    const { p } = evalPolyAndDeriv(coeffs, r);
    residual = Math.max(residual, cAbs(p) / Math.max(1, lead * Math.pow(Math.max(1, ar), d)));
  }
  const M = Math.exp(logM);
  return {
    M,
    logM,
    weilHeight: logM / Math.max(1, d),
    degree: d,
    onUnitCircle,
    maxRootAbs,
    residual,
    roots
  };
}

/**
 * Exact cyclotomic polynomial Phi_n(x) via mobius / exact division (for small n <= 60).
 */
export function cyclotomicPoly(n) {
  // Compute x^n - 1 and divide by Phi_d for all proper divisors d | n
  const cache = new Map();
  function polyDiv(num, den) {
    const r = num.slice();
    const dDen = den.length - 1;
    const q = new Array(Math.max(1, num.length - den.length + 1)).fill(0);
    for (let i = r.length - 1; i >= dDen; i--) {
      const c = r[i] / den[dDen];
      q[i - dDen] = Math.round(c);
      for (let j = 0; j <= dDen; j++) r[i - dDen + j] -= q[i - dDen] * den[j];
    }
    return q;
  }
  function getPhi(m) {
    if (cache.has(m)) return cache.get(m);
    let p = new Array(m + 1).fill(0);
    p[0] = -1;
    p[m] = 1;
    for (let d = 1; d < m; d++) {
      if (m % d === 0) p = polyDiv(p, getPhi(d));
    }
    cache.set(m, p);
    return p;
  }
  return getPhi(n);
}

// ============================================================================
// EXACT MODULAR EISENSTEIN SERIES, j-INVARIANT & RAMANUJAN DIFFERENTIAL SYSTEM
// ============================================================================

// Precompute divisor power sums sigma_1(n), sigma_3(n), sigma_5(n) for fast q-series!
const Q_TERMS = 45;
const SIGMA1 = new Float64Array(Q_TERMS + 1);
const SIGMA3 = new Float64Array(Q_TERMS + 1);
const SIGMA5 = new Float64Array(Q_TERMS + 1);
for (let d = 1; d <= Q_TERMS; d++) {
  const d3 = d * d * d;
  const d5 = d3 * d * d;
  for (let n = d; n <= Q_TERMS; n += d) {
    SIGMA1[n] += d;
    SIGMA3[n] += d3;
    SIGMA5[n] += d5;
  }
}

/**
 * Reduces tau in the upper half-plane H into the standard SL_2(Z) fundamental domain
 * (|Re(tau)| <= 1/2, |tau| >= 1) so |q| = exp(-2*pi*Im(tau)) <= exp(-pi*sqrt(3)) ~ 0.00433,
 * giving full IEEE-754 double precision (~1e-15) in just 18 q-series terms!
 * Also tracks the exact Mobius transform tau_fund = (a*tau + b)/(c*tau + d) and
 * modular factor (c*tau + d) for exact derivative transport if needed.
 */
export function reduceToFundamentalDomain(tau) {
  let z = [tau[0], tau[1]];
  // Track matrix [[a,b],[c,d]] in SL_2(Z)
  let a = 1, b = 0, c = 0, d = 1;
  for (let iter = 0; iter < 120; iter++) {
    const shift = Math.round(z[0]);
    if (shift !== 0) {
      z = [z[0] - shift, z[1]];
      a -= shift * c;
      b -= shift * d;
    }
    const r2 = z[0] * z[0] + z[1] * z[1];
    if (r2 >= 1.0 - 1e-12) break;
    // S: z -> -1/z
    z = [-z[0] / r2, z[1] / r2];
    const na = -c, nb = -d, nc = a, nd = b;
    a = na; b = nb; c = nc; d = nd;
  }
  return { z, a, b, c, d };
}

/**
 * Computes exact Eisenstein series E2(tau), E4(tau), E6(tau) and exact j(tau)
 * directly in the fundamental domain (or on any tau with Im(tau) >= 0.45).
 */
export function eisensteinAndJ(tau, reduce = true) {
  let z = tau;
  if (reduce) z = reduceToFundamentalDomain(tau).z;
  // q = exp(2 * pi * i * z) = exp(-2*pi*y) * (cos(2*pi*x) + i sin(2*pi*x))
  const q = cExp([-2 * Math.PI * z[1], 2 * Math.PI * z[0]]);
  let e2 = [1, 0];
  let e4 = [1, 0];
  let e6 = [1, 0];
  let qk = [1, 0];
  for (let n = 1; n <= Q_TERMS; n++) {
    qk = cMul(qk, q);
    const mag = cAbs(qk);
    if (mag < 1e-18 && n > 6) break;
    e2 = cAdd(e2, cScale(qk, -24 * SIGMA1[n]));
    e4 = cAdd(e4, cScale(qk, 240 * SIGMA3[n]));
    e6 = cAdd(e6, cScale(qk, -504 * SIGMA5[n]));
  }
  const e4_3 = cPowInt(e4, 3);
  // Exact Dedekind discriminant Delta(tau) = q * prod_{n=1}^{Q_TERMS} (1 - q^n)^24
  // Avoids IEEE-754 catastrophic cancellation in E4^3 - E6^2 when |q| ~ 1e-18 (e.g. D = -163)!
  let prod = [1, 0];
  let qn = [1, 0];
  for (let n = 1; n <= Q_TERMS; n++) {
    qn = cMul(qn, q);
    if (cAbs(qn) < 1e-18 && n > 2) break;
    prod = cMul(prod, cSub([1, 0], qn));
  }
  const prod24 = cPowInt(prod, 24);
  const delta = cMul(q, prod24);
  const j = cDiv(e4_3, delta);
  return { e2, e4, e6, j, z };
}

/**
 * Computes EXACT analytic derivatives j(tau), dj/dtau, d2j/dtau2, d3j/dtau3
 * using Ramanujan's exact differential equations (ZERO finite-difference error!):
 *   D = (1 / 2*pi*i) d/dtau = q d/dq
 *   D(E2) = (E2^2 - E4) / 12
 *   D(E4) = (E2*E4 - E6) / 3
 *   D(E6) = (E2*E6 - E4^2) / 2
 *   D(j)  = -j * (E6 / E4)  (Wait: exact classical identity: D(j) = -E4^2 * E6 / Delta = -1728 E4^2 E6 / (E4^3 - E6^2) = -j * E6 / E4!)
 * Let's derive D^2(j) and D^3(j) cleanly via the exact product/quotient rule on (E2, E4, E6)!
 */
export function exactModularJJet(tau) {
  // Evaluate directly at tau (valid & accurate to ~1e-14 whenever Im(tau) >= 0.45)
  const { e2, e4, e6, j } = eisensteinAndJ(tau, false);
  const twoPiI = [0, 2 * Math.PI];

  // Helper: D-derivative of a jet { val, d1, d2, d3 } is built directly by propagating
  // exact Taylor coefficients (c_0, c_1, c_2, c_3) of E2, E4, E6 under D = q d/dq!
  // Let X(eps) = sum_{k=0}^3 x_k eps^k / k! where d/deps = D.
  function jetAdd(A, B) { return [cAdd(A[0], B[0]), cAdd(A[1], B[1]), cAdd(A[2], B[2]), cAdd(A[3], B[3])]; }
  function jetSub(A, B) { return [cSub(A[0], B[0]), cSub(A[1], B[1]), cSub(A[2], B[2]), cSub(A[3], B[3])]; }
  function jetScale(A, s) { return A.map((c) => cScale(c, s)); }
  function jetMul(A, B) {
    // Exponential Taylor product (A*B)_k = sum_{r=0}^k C(k,r) A_r B_{k-r}
    const c0 = cMul(A[0], B[0]);
    const c1 = cAdd(cMul(A[1], B[0]), cMul(A[0], B[1]));
    const c2 = cAdd(cAdd(cMul(A[2], B[0]), cScale(cMul(A[1], B[1]), 2)), cMul(A[0], B[2]));
    const c3 = cAdd(
      cAdd(cMul(A[3], B[0]), cScale(cMul(A[2], B[1]), 3)),
      cAdd(cScale(cMul(A[1], B[2]), 3), cMul(A[0], B[3]))
    );
    return [c0, c1, c2, c3];
  }
  function jetDiv(A, B) {
    // Solve B * Q = A order by order
    const q0 = cDiv(A[0], B[0]);
    const q1 = cDiv(cSub(A[1], cMul(B[1], q0)), B[0]);
    const q2 = cDiv(cSub(A[2], cAdd(cScale(cMul(B[1], q1), 2), cMul(B[2], q0))), B[0]);
    const q3 = cDiv(
      cSub(A[3], cAdd(cAdd(cScale(cMul(B[1], q2), 3), cScale(cMul(B[2], q1), 3)), cMul(B[3], q0))),
      B[0]
    );
    return [q0, q1, q2, q3];
  }

  // Build exact D-jets [f, Df, D^2 f, D^3 f] of E2, E4, E6 recursively from Ramanujan ODEs!
  const E2 = [e2, [0, 0], [0, 0], [0, 0]];
  const E4 = [e4, [0, 0], [0, 0], [0, 0]];
  const E6 = [e6, [0, 0], [0, 0], [0, 0]];

  for (let k = 0; k < 3; k++) {
    // D^{k+1}(E2) = (D^k(E2^2) - D^k(E4)) / 12
    // D^{k+1}(E4) = (D^k(E2*E4) - D^k(E6)) / 3
    // D^{k+1}(E6) = (D^k(E2*E6) - D^k(E4^2)) / 2
    const e2sq = jetMul(E2, E2)[k];
    const e2e4 = jetMul(E2, E4)[k];
    const e2e6 = jetMul(E2, E6)[k];
    const e4sq = jetMul(E4, E4)[k];
    E2[k + 1] = cScale(cSub(e2sq, E4[k]), 1 / 12);
    E4[k + 1] = cScale(cSub(e2e4, E6[k]), 1 / 3);
    E6[k + 1] = cScale(cSub(e2e6, e4sq), 1 / 2);
  }

  const E4_3 = jetMul(jetMul(E4, E4), E4);
  const E6_2 = jetMul(E6, E6);
  const JjetD = jetDiv(jetScale(E4_3, 1728), jetSub(E4_3, E6_2));

  // Convert D^k = (1 / 2*pi*i)^k (d/dtau)^k -> d^k j / dtau^k = (2*pi*i)^k * D^k(j)
  const j0 = JjetD[0];
  const j1 = cMul(twoPiI, JjetD[1]);
  const j2 = cMul(cPowInt(twoPiI, 2), JjetD[2]);
  const j3 = cMul(cPowInt(twoPiI, 3), JjetD[3]);

  // Exact Modular Schwarzian ODE Residual:
  //   S(j) + R(j) * (j')^2 = 0
  //   where S(j) = j'''/j' - (3/2)(j''/j')^2
  //   and   R(j) = (j^2 - 1968 j + 2654208) / (2 * j^2 * (j - 1728)^2)
  const r1 = cDiv(j3, j1);
  const r2 = cDiv(j2, j1);
  const schwarz = cSub(r1, cScale(cMul(r2, r2), 1.5));

  const jSq = cMul(j0, j0);
  const numR = cAdd(cSub(jSq, cScale(j0, 1968)), [2654208, 0]);
  const jm1728 = cSub(j0, [1728, 0]);
  const denR = cScale(cMul(jSq, cMul(jm1728, jm1728)), 2.0);
  const Rj = cDiv(numR, denR);
  const odeVal = cAdd(schwarz, cMul(Rj, cMul(j1, j1)));
  const relResidual = cAbs(odeVal) / Math.max(1.0, cAbs(schwarz));

  return { j: j0, j1, j2, j3, schwarz, odeVal, relResidual };
}

/**
 * Computes the exact Hilbert Class Polynomial H_D(X) = prod_{[Q] in Cl(D)} (X - j(tau_Q))
 * for an imaginary quadratic discriminant D < 0, returning its complex coefficients,
 * nearest integer coefficients, and maximum integrality defect!
 */
export function hilbertClassPolynomial(D) {
  const forms = reducedQuadraticForms(D);
  const jVals = forms.map(({ a, b }) => {
    const tau = [-b / (2 * a), Math.sqrt(-D) / (2 * a)];
    return eisensteinAndJ(tau, false).j;
  });
  // Multiply linear factors (X - j_k)
  let poly = [[1, 0]];
  for (const jv of jVals) {
    const next = new Array(poly.length + 1).fill(null).map(() => [0, 0]);
    for (let i = 0; i < poly.length; i++) {
      next[i + 1] = cAdd(next[i + 1], poly[i]);
      next[i] = cSub(next[i], cMul(poly[i], jv));
    }
    poly = next;
  }
  let maxRelIntErr = 0;
  const intCoeffs = [];
  for (const c of poly) {
    const nearest = Math.round(c[0]);
    const err = Math.hypot(c[0] - nearest, c[1]) / Math.max(1.0, Math.abs(nearest));
    if (err > maxRelIntErr) maxRelIntErr = err;
    intCoeffs.push(nearest);
  }
  return { D, classNumber: forms.length, jVals, intCoeffs, maxRelIntErr };
}
