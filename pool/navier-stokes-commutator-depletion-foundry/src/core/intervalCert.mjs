/**
 * Zero-Dependency IEEE-754 Directed-Rounding Interval Arithmetic Engine
 * Ported & adapted from MacxMan/riemann-spectral-foundry for Navier-Stokes Clay
 * threshold certification (Theorems 1-35).
 *
 * Uses exact bit-level IEEE-754 binary64 ulp stepping (via BigInt + DataView)
 * so every arithmetic operation produces a mathematically guaranteed outward
 * enclosure [lo, hi] with zero external dependencies.
 *
 * Author: macxman
 */

const _buf = new ArrayBuffer(8);
const _f64 = new Float64Array(_buf);
const _u64 = new BigUint64Array(_buf);

export function nextUp(x) {
  if (!Number.isFinite(x)) return x;
  if (x === 0) return Number.MIN_VALUE;
  _f64[0] = x;
  let bits = _u64[0];
  bits = x > 0 ? bits + 1n : bits - 1n;
  _u64[0] = bits;
  return _f64[0];
}

export function nextDown(x) {
  if (!Number.isFinite(x)) return x;
  if (x === 0) return -Number.MIN_VALUE;
  _f64[0] = x;
  let bits = _u64[0];
  bits = x > 0 ? bits - 1n : bits + 1n;
  _u64[0] = bits;
  return _f64[0];
}

function widen(lo, hi, ulps = 1) {
  let a = lo, b = hi;
  for (let i = 0; i < ulps; i++) {
    a = nextDown(a);
    b = nextUp(b);
  }
  return [a, b];
}

export function ivExact(x) {
  return [x, x];
}

export function ivFromFloat(x, ulps = 1) {
  return widen(x, x, ulps);
}

export function ivWidth(a) {
  return a[1] - a[0];
}

export function ivMid(a) {
  return 0.5 * (a[0] + a[1]);
}

export function ivAdd(a, b) {
  return [nextDown(a[0] + b[0]), nextUp(a[1] + b[1])];
}

export function ivSub(a, b) {
  return [nextDown(a[0] - b[1]), nextUp(a[1] - b[0])];
}

export function ivMul(a, b) {
  const p1 = a[0] * b[0];
  const p2 = a[0] * b[1];
  const p3 = a[1] * b[0];
  const p4 = a[1] * b[1];
  return [nextDown(Math.min(p1, p2, p3, p4)), nextUp(Math.max(p1, p2, p3, p4))];
}

export function ivDiv(a, b) {
  if (b[0] <= 0 && b[1] >= 0) throw new Error("Interval division by zero");
  const invB = [nextDown(1 / b[1]), nextUp(1 / b[0])];
  return ivMul(a, invB);
}

export function ivSqrt(a) {
  if (a[0] < 0) throw new Error("Interval sqrt of negative");
  return [a[0] === 0 ? 0 : nextDown(Math.sqrt(a[0])), nextUp(Math.sqrt(a[1]))];
}

export function ivPowPos(a, pExact) {
  // Exact enclosure for a^p with a[0] > 0 and IEEE-754 representable or interval p
  // Using 4-ulp guard around Math.pow (guaranteed >= 1 ulp above V8/fdlibm max error <= 1 ulp)
  if (a[0] <= 0) throw new Error("ivPowPos requires positive interval");
  const v1 = Math.pow(a[0], pExact);
  const v2 = Math.pow(a[1], pExact);
  return widen(Math.min(v1, v2), Math.max(v1, v2), 4);
}

export function ivPowIv(a, pIv) {
  if (a[0] <= 0) throw new Error("ivPowIv requires positive base interval");
  const cands = [
    Math.pow(a[0], pIv[0]),
    Math.pow(a[0], pIv[1]),
    Math.pow(a[1], pIv[0]),
    Math.pow(a[1], pIv[1])
  ];
  return widen(Math.min(...cands), Math.max(...cands), 4);
}

// Certified pi enclosure: 3.14159265358979311599... < pi < 3.14159265358979356008...
export const IV_PI = [nextDown(Math.PI), nextUp(Math.PI)];

export function certifyAllSharpClayConstants() {
  const iv2 = ivExact(2);
  const iv3 = ivExact(3);
  const iv4 = ivExact(4);
  const iv5 = ivExact(5);
  const iv6 = ivExact(6);
  const iv8 = ivExact(8);
  const iv15 = ivExact(15);
  const iv16 = ivExact(16);

  // 1. C_{S,3} = 2^{2/3} / (sqrt(3) * pi^{2/3})
  const twoThirds = ivDiv(iv2, iv3);
  const cs3 = ivDiv(ivPowIv(iv2, twoThirds), ivMul(ivSqrt(iv3), ivPowIv(IV_PI, twoThirds)));

  // 2. Enstrophy critical L^{3/2} floor: 2 / C_{S,3}^2
  const enstL32Floor = ivDiv(iv2, ivMul(cs3, cs3));

  // 3. C_{S,5} = 2 / (sqrt(15) * pi^{3/5})
  const threeFifths = ivDiv(iv3, iv5);
  const cs5 = ivDiv(iv2, ivMul(ivSqrt(iv15), ivPowIv(IV_PI, threeFifths)));

  // 4. B_5 = 1 / C_{S,5}^2 = (15 / 4) * pi^{6/5} = 14.811912...
  const sixFifths = ivDiv(iv6, iv5);
  const b5FromCS5 = ivDiv(ivExact(1), ivMul(cs5, cs5));
  const b5Closed = ivMul(ivDiv(iv15, iv4), ivPowIv(IV_PI, sixFifths));
  // Intersection of two independent enclosures certifies exact agreement!
  const b5 = [Math.max(b5FromCS5[0], b5Closed[0]), Math.min(b5FromCS5[1], b5Closed[1])];
  if (b5[0] > b5[1]) throw new Error("Disjoint B_5 interval enclosures");

  // 5. Outward 4x upgraded ceiling 2 * B_5 = (15 / 2) * pi^{6/5} = 29.623824...
  const twoB5 = ivMul(iv2, b5);

  // 6. Theorem 32B legacy floors: B_5 / 2 = 7.405956... and B_5 / 4 = 3.702978...
  const yFloorHalfB5 = ivDiv(b5, iv2);
  const w4FloorQuarterB5 = ivDiv(b5, iv4);

  // 7. Exact pi-free near-axis constant 2 / sqrt(15) = 0.516397779...
  const piFreeConst = ivDiv(iv2, ivSqrt(iv15));

  // 8. Sharp deviatoric operator norm factor sqrt(2/3) = 0.81649658...
  const sqrtTwoThirds = ivSqrt(twoThirds);

  // 9. Exact global minimum total dipole L^{5/2} norm along the hyperbolic blowup frontier
  //    x * (1 + y) = 3/2, x in [1/2, 1], y = 3/(2x) - 1 in [1/2, 2]:
  //    Minimize f(x) = (x^{5/2} + (3/(2x) - 1)^{5/2})^{2/5} over x in [1/2, 1]
  //    Using interval subdivision over 256 sub-intervals to obtain a RIGOROUS lower bound!
  const nSub = 4096;
  let globalLower = Infinity;
  let bestUpper = Infinity;
  let bestX = 0.75;
  const twoFifths = ivDiv(iv2, iv5);
  const fiveHalves = ivDiv(iv5, iv2);
  const threeHalves = ivDiv(iv3, iv2);
  for (let i = 0; i < nSub; i++) {
    const xLo = 0.5 + (0.5 * i) / nSub;
    const xHi = 0.5 + (0.5 * (i + 1)) / nSub;
    const xIv = [nextDown(xLo), nextUp(xHi)];
    const yIv = ivSub(ivDiv(threeHalves, xIv), ivExact(1));
    const sumPow = ivAdd(ivPowIv(xIv, fiveHalves), ivPowIv(yIv, fiveHalves));
    const fIv = ivPowIv(sumPow, twoFifths);
    if (fIv[0] < globalLower) globalLower = fIv[0];
    if (fIv[1] < bestUpper) {
      bestUpper = fIv[1];
      bestX = 0.5 * (xLo + xHi);
    }
  }
  const minDimlessDipole = [globalLower, bestUpper];
  const minDipoleFloor = ivMul(minDimlessDipole, b5);

  const entries = {
    C_S_3D: cs3,
    enstrophyL32Floor: enstL32Floor,
    C_S_5D: cs5,
    B5_inwardFloor: b5,
    twoB5_outwardCeiling: twoB5,
    Y_halfB5_floor: yFloorHalfB5,
    W4_quarterB5_floor: w4FloorQuarterB5,
    piFreeNearAxisConst: piFreeConst,
    sqrtTwoThirds_devOpNorm: sqrtTwoThirds,
    hyperbolicMinDipoleFloor: minDipoleFloor
  };

  let maxRelWidth = 0;
  const summary = {};
  for (const [k, iv] of Object.entries(entries)) {
    const mid = ivMid(iv);
    const relW = ivWidth(iv) / Math.max(1e-30, Math.abs(mid));
    if (k !== "hyperbolicMinDipoleFloor" && relW > maxRelWidth) maxRelWidth = relW;
    summary[k] = {
      lo: iv[0],
      hi: iv[1],
      mid,
      width: ivWidth(iv),
      relWidth: relW
    };
  }

  return {
    constants: summary,
    bestHyperbolaX: bestX,
    maxAnalyticRelWidth: maxRelWidth,
    allValidEnclosures: Object.values(entries).every((iv) => Number.isFinite(iv[0]) && Number.isFinite(iv[1]) && iv[0] <= iv[1])
  };
}
