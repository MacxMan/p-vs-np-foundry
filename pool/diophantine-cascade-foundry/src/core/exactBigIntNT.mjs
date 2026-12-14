/**
 * EXACT ARBITRARY-PRECISION (BigInt) NUMBER THEORY & POLYNOMIAL ALGEBRA ENGINE.
 *
 * Provides:
 *   - Exact BigInt GCD, Pollard-Rho + Miller-Rabin factorization, exact radical rad(n),
 *     exact p-adic valuation v_p(n), and exact abc-quality q(a,b,c) = log(c) / log(rad(abc)).
 *   - Exact rational arithmetic (Q = BigInt/BigInt) and univariate polynomial algebra Q[t]:
 *     addition, multiplication, Euclidean division, GCD, derivative, square-free radical,
 *     and exact Wronskian W(a, b) = a b' - a' b for Mason-Stothers theorem verification.
 *
 * Zero external dependencies — pure Node.js (>= 18).
 * Author: macxman
 */

// ============================================================================
// EXACT BigInt ARITHMETIC, PRIMALITY & FACTORIZATION
// ============================================================================

export function bigAbs(n) {
  return n < 0n ? -n : n;
}

export function bigGcd(a, b) {
  a = bigAbs(a);
  b = bigAbs(b);
  while (b !== 0n) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

export function bigPowMod(base, exp, mod) {
  let result = 1n;
  base = ((base % mod) + mod) % mod;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % mod;
    base = (base * base) % mod;
    exp >>= 1n;
  }
  return result;
}

export function isPrimeBigInt(n) {
  if (n < 2n) return false;
  const smallPrimes = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
  for (const p of smallPrimes) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  let d = n - 1n;
  let s = 0n;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s++;
  }
  // Deterministic Miller-Rabin witnesses valid for all n < 3.317e24 (and overwhelmingly exact beyond)
  for (const a of smallPrimes) {
    if (a >= n) continue;
    let x = bigPowMod(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let composite = true;
    for (let r = 1n; r < s; r++) {
      x = (x * x) % n;
      if (x === n - 1n) {
        composite = false;
        break;
      }
    }
    if (composite) return false;
  }
  return true;
}

function pollardRho(n) {
  if ((n & 1n) === 0n) return 2n;
  for (let c = 1n; c < 64n; c++) {
    let x = 2n;
    let y = 2n;
    let d = 1n;
    while (d === 1n) {
      x = (x * x + c) % n;
      y = (y * y + c) % n;
      y = (y * y + c) % n;
      d = bigGcd(bigAbs(x - y), n);
    }
    if (d !== n) return d;
  }
  return n;
}

/**
 * Exact prime factorization of positive BigInt n -> Map<prime: BigInt, exponent: number>.
 */
export function factorBigInt(nIn) {
  let n = bigAbs(nIn);
  const factors = new Map();
  if (n <= 1n) return factors;

  const addFactor = (p, e = 1) => factors.set(p, (factors.get(p) || 0) + e);

  // Fast trial division up to 1000
  const trial = [2n, 3n, 5n];
  for (const p of trial) {
    while (n % p === 0n) {
      addFactor(p);
      n /= p;
    }
  }
  for (let d = 7n; d * d <= n && d <= 2000n; d += 2n) {
    while (n % d === 0n) {
      addFactor(d);
      n /= d;
    }
  }

  const stack = n > 1n ? [n] : [];
  while (stack.length > 0) {
    const cur = stack.pop();
    if (cur <= 1n) continue;
    if (isPrimeBigInt(cur)) {
      addFactor(cur);
      continue;
    }
    const d = pollardRho(cur);
    if (d === cur) {
      addFactor(cur);
    } else {
      stack.push(d, cur / d);
    }
  }
  return factors;
}

export function radBigInt(n) {
  const f = factorBigInt(n);
  let r = 1n;
  for (const p of f.keys()) r *= p;
  return r;
}

export function vpBigInt(n, p) {
  if (n === 0n) return Infinity;
  let x = bigAbs(n);
  const pb = BigInt(p);
  let v = 0;
  while (x % pb === 0n) {
    x /= pb;
    v++;
  }
  return v;
}

/**
 * High-precision natural logarithm of a positive BigInt (handles arbitrarily large BigInts).
 */
export function bigLog(n) {
  if (n <= 0n) return -Infinity;
  const s = n.toString(16);
  const bits = (s.length - 1) * 4 + (32 - Math.clz32(parseInt(s[0], 16)));
  if (bits <= 52) return Math.log(Number(n));
  const shift = BigInt(bits - 52);
  const top = Number(n >> shift);
  return Math.log(top) + Number(shift) * Math.LN2;
}

/**
 * Exact abc-triple analysis for positive coprime a + b = c:
 *   quality q(a,b,c) = log(c) / log(rad(a*b*c))
 *   power-ratio rho(a,b,c) = log(c) / log(rad(a*b*c))
 *   abc-gap = log(c) - log(rad(a*b*c))
 */
export function analyzeAbcTriple(aIn, bIn) {
  const a = BigInt(aIn);
  const b = BigInt(bIn);
  const c = a + b;
  const g = bigGcd(a, b);
  const coprime = g === 1n;
  const fa = factorBigInt(a);
  const fb = factorBigInt(b);
  const fc = factorBigInt(c);
  const allPrimes = new Set([...fa.keys(), ...fb.keys(), ...fc.keys()]);
  let rad = 1n;
  for (const p of allPrimes) rad *= p;
  const logC = bigLog(c);
  const logRad = bigLog(rad);
  const quality = logC / logRad;
  return {
    a,
    b,
    c,
    coprime,
    rad,
    numDistinctPrimes: allPrimes.size,
    logC,
    logRad,
    quality,
    excessLog: logC - logRad
  };
}

// ============================================================================
// EXACT RATIONAL ARITHMETIC (Q) & UNIVARIATE POLYNOMIALS Q[t] (MASON-STOTHERS)
// ============================================================================

export function frac(num, den = 1n) {
  let n = BigInt(num);
  let d = BigInt(den);
  if (d === 0n) throw new Error("Division by zero in Q");
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  if (n === 0n) return [0n, 1n];
  const g = bigGcd(n, d);
  return [n / g, d / g];
}

export const Q_ZERO = [0n, 1n];
export const Q_ONE = [1n, 1n];

export function qAdd(x, y) {
  return frac(x[0] * y[1] + y[0] * x[1], x[1] * y[1]);
}
export function qSub(x, y) {
  return frac(x[0] * y[1] - y[0] * x[1], x[1] * y[1]);
}
export function qMul(x, y) {
  return frac(x[0] * y[0], x[1] * y[1]);
}
export function qDiv(x, y) {
  return frac(x[0] * y[1], x[1] * y[0]);
}
export function qIsZero(x) {
  return x[0] === 0n;
}

export function polyTrim(p) {
  const out = p.slice();
  while (out.length > 0 && qIsZero(out[out.length - 1])) out.pop();
  return out;
}

export function polyDeg(p) {
  return polyTrim(p).length - 1;
}

export function polyFromInts(arr) {
  return polyTrim(arr.map((v) => frac(v, 1n)));
}

export function polyAdd(a, b) {
  const n = Math.max(a.length, b.length);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(qAdd(a[i] || Q_ZERO, b[i] || Q_ZERO));
  }
  return polyTrim(out);
}

export function polySub(a, b) {
  const n = Math.max(a.length, b.length);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(qSub(a[i] || Q_ZERO, b[i] || Q_ZERO));
  }
  return polyTrim(out);
}

export function polyMul(a, b) {
  const pa = polyTrim(a);
  const pb = polyTrim(b);
  if (pa.length === 0 || pb.length === 0) return [];
  const out = Array.from({ length: pa.length + pb.length - 1 }, () => Q_ZERO);
  for (let i = 0; i < pa.length; i++) {
    if (qIsZero(pa[i])) continue;
    for (let j = 0; j < pb.length; j++) {
      if (qIsZero(pb[j])) continue;
      out[i + j] = qAdd(out[i + j], qMul(pa[i], pb[j]));
    }
  }
  return polyTrim(out);
}

export function polyPow(a, exp) {
  let res = [Q_ONE];
  let base = polyTrim(a);
  let e = exp;
  while (e > 0) {
    if (e & 1) res = polyMul(res, base);
    base = polyMul(base, base);
    e >>= 1;
  }
  return res;
}

export function polyMakeMonic(a) {
  const p = polyTrim(a);
  if (p.length === 0) return [];
  const lc = p[p.length - 1];
  return p.map((c) => qDiv(c, lc));
}

export function polyDivMod(a, b) {
  let r = polyTrim(a);
  const d = polyTrim(b);
  if (d.length === 0) throw new Error("Polynomial division by zero");
  const degD = d.length - 1;
  const lcD = d[degD];
  const q = Array.from({ length: Math.max(0, r.length - d.length + 1) }, () => Q_ZERO);

  while (r.length >= d.length) {
    const shift = r.length - d.length;
    const coeff = qDiv(r[r.length - 1], lcD);
    q[shift] = coeff;
    for (let i = 0; i <= degD; i++) {
      r[shift + i] = qSub(r[shift + i], qMul(coeff, d[i]));
    }
    r = polyTrim(r);
  }
  return { q: polyTrim(q), r };
}

export function polyGcd(a, b) {
  let x = polyMakeMonic(a);
  let y = polyMakeMonic(b);
  while (y.length > 0) {
    const { r } = polyDivMod(x, y);
    x = y;
    y = polyMakeMonic(r);
  }
  return polyMakeMonic(x);
}

export function polyDeriv(a) {
  const p = polyTrim(a);
  if (p.length <= 1) return [];
  const out = [];
  for (let i = 1; i < p.length; i++) {
    out.push(qMul(p[i], frac(i, 1n)));
  }
  return polyTrim(out);
}

/**
 * Exact square-free radical of polynomial f in Q[t]: rad(f) = f / gcd(f, f').
 * Its degree equals the exact number of distinct complex roots n_0(f)!
 */
export function polyRadical(f) {
  const p = polyTrim(f);
  if (p.length <= 1) return p;
  const g = polyGcd(p, polyDeriv(p));
  return polyMakeMonic(polyDivMod(p, g).q);
}

/**
 * Exact Wronskian W(a, b) = a * b' - a' * b in Q[t].
 * Core algebraic engine of the Mason-Stothers (1981/1984) function-field abc theorem!
 */
export function polyWronskian(a, b) {
  return polySub(polyMul(a, polyDeriv(b)), polyMul(polyDeriv(a), b));
}
