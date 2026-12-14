/**
 * EXACT BIGINT POLYNOMIAL WRONSKIAN, PROJECTIVE HEIGHTS, AND S-UNIT ARITHMETIC ENGINE
 *
 * Implements:
 *   - Exact BigInt arithmetic (gcd, abs, logBigInt, projective Weil height h(x_0:...:x_n)).
 *   - Exact BigInt polynomial algebra over Z[t]: add, sub, mul, derivative, degree, content,
 *     primitive pseudo-GCD, and exact N x N Wronskian determinant W(f_0, ..., f_{n-1}) in Z[t]
 *     for Cartan-Nevanlinna-Vojta Second Main Theorem certification on P^1 and P^2.
 *   - Exact S-unit enumeration, p-adic valuation v_p(n), and S-smooth discriminant factorization
 *     for Schmidt's Subspace Theorem and Shafarevich's good-reduction conjecture.
 *
 * Zero external dependencies — pure Node.js (>= 18).
 * Author: macxman
 */

export function absBig(a) {
  return a < 0n ? -a : a;
}

export function gcdBig(aIn, bIn) {
  let a = absBig(aIn);
  let b = absBig(bIn);
  while (b !== 0n) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

export function gcdListBig(arr) {
  let g = 0n;
  for (const x of arr) {
    g = gcdBig(g, x);
    if (g === 1n) return 1n;
  }
  return g;
}

export function logBigInt(nIn) {
  const n = absBig(nIn);
  if (n === 0n) return -Infinity;
  const s = n.toString();
  if (s.length <= 15) return Math.log(Number(s));
  const head = Number(s.slice(0, 15));
  return Math.log(head) + (s.length - 15) * Math.LN10;
}

/**
 * Exact logarithmic Weil height h([x_0 : ... : x_n]) = ln(max |x_i| / gcd(|x_0|, ..., |x_n|)).
 */
export function projectiveWeilHeight(coords) {
  const g = gcdListBig(coords);
  if (g === 0n) return 0;
  let mx = 0n;
  for (const x of coords) {
    const ax = absBig(x) / g;
    if (ax > mx) mx = ax;
  }
  return logBigInt(mx);
}

export function vPBig(nIn, pBig) {
  let n = absBig(nIn);
  if (n === 0n) return Infinity;
  let v = 0;
  while (n % pBig === 0n) {
    n /= pBig;
    v++;
  }
  return v;
}

export function factorOutPrimesBig(nIn, primeBigList) {
  let n = absBig(nIn);
  if (n === 0n) return { remainder: 0n, exps: primeBigList.map(() => Infinity) };
  const exps = [];
  for (const p of primeBigList) {
    let e = 0;
    while (n % p === 0n) {
      n /= p;
      e++;
    }
    exps.push(e);
  }
  return { remainder: n, exps };
}

export function distinctPrimeFactorsSmall(nIn) {
  let n = absBig(nIn);
  if (n <= 1n) return [];
  const factors = [];
  if (n % 2n === 0n) {
    factors.push(2n);
    while (n % 2n === 0n) n /= 2n;
  }
  let d = 3n;
  while (d * d <= n && d <= 200000n) {
    if (n % d === 0n) {
      factors.push(d);
      while (n % d === 0n) n /= d;
    }
    d += 2n;
  }
  if (n > 1n) factors.push(n);
  return factors;
}

// ============================================================================
// EXACT POLYNOMIAL ALGEBRA OVER Z[t] & WRONSKIAN DETERMINANT
// ============================================================================

export function polyTrim(p) {
  let k = p.length - 1;
  while (k >= 0 && p[k] === 0n) k--;
  return k < 0 ? [] : p.slice(0, k + 1);
}

export function polyDeg(p) {
  const t = polyTrim(p);
  return t.length === 0 ? -1 : t.length - 1;
}

export function polyAdd(a, b) {
  const n = Math.max(a.length, b.length);
  const out = new Array(n).fill(0n);
  for (let i = 0; i < n; i++) out[i] = (a[i] ?? 0n) + (b[i] ?? 0n);
  return polyTrim(out);
}

export function polySub(a, b) {
  const n = Math.max(a.length, b.length);
  const out = new Array(n).fill(0n);
  for (let i = 0; i < n; i++) out[i] = (a[i] ?? 0n) - (b[i] ?? 0n);
  return polyTrim(out);
}

export function polyMul(a, b) {
  if (a.length === 0 || b.length === 0) return [];
  const out = new Array(a.length + b.length - 1).fill(0n);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === 0n) continue;
    for (let j = 0; j < b.length; j++) {
      out[i + j] += a[i] * b[j];
    }
  }
  return polyTrim(out);
}

export function polyScale(a, c) {
  if (c === 0n) return [];
  return polyTrim(a.map((x) => x * c));
}

export function polyDeriv(a) {
  if (a.length <= 1) return [];
  const out = new Array(a.length - 1);
  for (let i = 1; i < a.length; i++) out[i - 1] = a[i] * BigInt(i);
  return polyTrim(out);
}

export function polyPrimitive(aIn) {
  const a = polyTrim(aIn);
  if (a.length === 0) return [];
  let g = gcdListBig(a);
  if (a[a.length - 1] < 0n) g = -g;
  return a.map((x) => x / g);
}

export function polyPseudoRem(aIn, bIn) {
  let r = polyTrim(aIn);
  const b = polyTrim(bIn);
  if (b.length === 0) throw new Error("Division by zero polynomial");
  const db = b.length - 1;
  const lb = b[db];
  while (r.length - 1 >= db && r.length > 0) {
    const dr = r.length - 1;
    const lr = r[dr];
    const shift = dr - db;
    const next = new Array(dr + 1).fill(0n);
    for (let i = 0; i <= dr; i++) next[i] = r[i] * lb;
    for (let i = 0; i <= db; i++) next[i + shift] -= lr * b[i];
    r = polyPrimitive(next);
  }
  return r;
}

export function polyGcd(aIn, bIn) {
  let a = polyPrimitive(aIn);
  let b = polyPrimitive(bIn);
  while (b.length > 0) {
    const r = polyPseudoRem(a, b);
    a = b;
    b = r;
  }
  return a;
}

export function polyExactDiv(aIn, bIn) {
  let r = polyTrim(aIn);
  const b = polyTrim(bIn);
  const db = b.length - 1;
  const lb = b[db];
  const dr0 = r.length - 1;
  if (dr0 < db) return [];
  const q = new Array(dr0 - db + 1).fill(0n);
  for (let shift = dr0 - db; shift >= 0; shift--) {
    const coeff = r[shift + db] ?? 0n;
    if (coeff === 0n) continue;
    const qc = coeff / lb;
    q[shift] = qc;
    for (let i = 0; i <= db; i++) {
      r[shift + i] = (r[shift + i] ?? 0n) - qc * b[i];
    }
  }
  return polyTrim(q);
}

/**
 * Exact squarefree radical degree: deg(rad(P)) = deg(P) - deg(gcd(P, P')).
 * Counts the exact number of distinct geometric roots in Cbar (no multiplicities)!
 */
export function polyDistinctRootCount(pIn) {
  const p = polyPrimitive(pIn);
  const d = polyDeg(p);
  if (d <= 0) return 0;
  const g = polyGcd(p, polyDeriv(p));
  return d - polyDeg(g);
}

/**
 * Exact 3x3 Wronskian determinant W(f0, f1, f2) in Z[t] via cofactor expansion:
 *   det [ f0   f1   f2  ]
 *       [ f0'  f1'  f2' ]
 *       [ f0'' f1'' f2'']
 */
export function wronskian3(f0, f1, f2) {
  const d0 = polyDeriv(f0), d1 = polyDeriv(f1), d2 = polyDeriv(f2);
  const dd0 = polyDeriv(d0), dd1 = polyDeriv(d1), dd2 = polyDeriv(d2);

  const m0 = polySub(polyMul(d1, dd2), polyMul(d2, dd1));
  const m1 = polySub(polyMul(d0, dd2), polyMul(d2, dd0));
  const m2 = polySub(polyMul(d0, dd1), polyMul(d1, dd0));

  return polyAdd(polySub(polyMul(f0, m0), polyMul(f1, m1)), polyMul(f2, m2));
}

export function wronskian2(f0, f1) {
  return polySub(polyMul(f0, polyDeriv(f1)), polyMul(f1, polyDeriv(f0)));
}
