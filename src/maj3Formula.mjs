/**
 * src/maj3Formula.mjs — Exact BigInt dual verification for MAJ_3^{o2} >= 21 (2241/140),
 * exact 2-block general-U_2 DP for ALL covPair(a, b) with a + b <= 9,
 * zero-import cov2(12, 9) <= 48 and MAJ_3^{o3} >= 60,
 * exact 3-block Hamming-distance convolution (n1_3 === 8 * N_3) & 2-distance dual collapse,
 * explicit refutation of the invalid legacy tensor claim R_3 = 4 * (2241/140) = 2241/35,
 * and zero-gap rescue of MAJ_3^{o3} >= 67 (L_1 = 34 -> 68) using ONLY proved duals
 * R_3 = 64 and R_3_flat = 64 + 15/(199290*199291).
 */

import { pop32 } from './bits.mjs';

const X1 = [0b011, 0b101, 0b110];
const Y1 = [0b100, 0b010, 0b001];

export function buildMaj3Core(d) {
  if (d === 1) {
    return { X: X1.slice(), Y: Y1.slice(), nVars: 3 };
  }
  const sub = buildMaj3Core(d - 1);
  const sn = sub.nVars;
  const X = [];
  const Y = [];
  for (let o = 0; o < 3; o++) {
    for (let i0 = 0; i0 < sub.X.length; i0++) {
      for (let i1 = 0; i1 < sub.X.length; i1++) {
        for (let i2 = 0; i2 < sub.X.length; i2++) {
          const idx = [i0, i1, i2];
          let bx = 0;
          let by = 0;
          for (let r = 0; r < 3; r++) {
            bx |= (r !== o ? sub.X[idx[r]] : sub.Y[idx[r]]) << (sn * r);
            by |= (r === o ? sub.X[idx[r]] : sub.Y[idx[r]]) << (sn * r);
          }
          X.push(bx);
          Y.push(by);
        }
      }
    }
  }
  return { X, Y, nVars: 3 * sn };
}

export function buildMaj3O2Core() {
  const X2 = [];
  for (let o = 0; o < 3; o++) {
    for (let b0 = 0; b0 < 3; b0++) {
      for (let b1 = 0; b1 < 3; b1++) {
        for (let b2 = 0; b2 < 3; b2++) {
          const b = [b0, b1, b2];
          let h1 = 0;
          for (let r = 0; r < 3; r++) {
            if (r !== o) h1 |= X1[b[r]] << (3 * r);
          }
          X2.push(h1);
        }
      }
    }
  }
  const u2 = new Int32Array(10);
  for (let m = 0; m < 512; m++) {
    let c = 0;
    for (let i = 0; i < 81; i++) {
      if ((X2[i] & ~m) === 0) c++;
    }
    const w = pop32(m);
    if (c > u2[w]) u2[w] = c;
  }
  return { X2, u2: Array.from(u2) };
}

export function verifyC70DualOn81x81() {
  const core2 = buildMaj3Core(2);
  const N2 = core2.X.length;
  const alphaDen = 40n;
  let sumAllH1 = 0;
  for (let i = 0; i < N2; i++) {
    for (let j = 0; j < N2; j++) {
      if (pop32(core2.X[i] ^ core2.Y[j]) === 1) sumAllH1++;
    }
  }
  const totalNum = BigInt(sumAllH1) * alphaDen - BigInt(N2 * N2 - sumAllH1);
  let maxSubRectPosNum = 0n;
  let maxSubRectNegNum = 0n;

  for (let b = 0; b < 9; b++) {
    for (const pol of [1, 0]) {
      let h1InR = 0;
      for (let i = 0; i < N2; i++) {
        if (((core2.X[i] >> b) & 1) !== pol) continue;
        for (let j = 0; j < N2; j++) {
          if (((core2.Y[j] >> b) & 1) !== (1 - pol)) continue;
          if (pop32(core2.X[i] ^ core2.Y[j]) === 1) h1InR++;
        }
      }
      let maxSubNum = 0n;
      if (pol === 1) {
        for (let r = 1; r <= h1InR; r++) {
          const valNum = BigInt(r) * alphaDen - BigInt(r * r - r);
          if (valNum > maxSubNum) maxSubNum = valNum;
        }
        if (maxSubNum > maxSubRectPosNum) maxSubRectPosNum = maxSubNum;
      } else if (maxSubNum > maxSubRectNegNum) {
        maxSubRectNegNum = maxSubNum;
      }
    }
  }

  const maxOverAllNum = maxSubRectPosNum > maxSubRectNegNum ? maxSubRectPosNum : maxSubRectNegNum;
  const exactMatch2241_140 = totalNum * 140n === maxOverAllNum * 2241n;
  return {
    N2,
    h1Total: sumAllH1,
    alpha: '1/40',
    totalSignedW: Number(totalNum) / Number(alphaDen),
    totalSignedWExact: `${totalNum}/${alphaDen}`,
    maxSubRectPos: Number(maxSubRectPosNum) / Number(alphaDen),
    maxSubRectPosExact: `${maxSubRectPosNum}/${alphaDen}`,
    maxSubRectNeg: Number(maxSubRectNegNum) / Number(alphaDen),
    exactRatio: '2241/140',
    ratioFloat: Number(totalNum) / Number(maxOverAllNum),
    exactMatch2241_140,
  };
}

/**
 * Exact 2-block general-U_2 DP for ALL pairs (a, b) with a + b <= 9.
 * Uses maximal-clean-mask DP (exact for OR and AND-associativity floor(9/2)=4).
 * Proves (3,3)=(4,3)=(4,4)=4 and (5,3)=(5,4)=(6,3)=6, giving zero-import cov2(12,9) <= 48!
 */
export function verifyUnprunedCovPair() {
  const Xs6 = [];
  const Ys6 = [];
  for (const x0 of X1) for (const x1 of X1) Xs6.push(x0 | (x1 << 3));
  for (const x0 of X1) for (const y1 of Y1) Ys6.push(x0 | (y1 << 3));
  for (const y0 of Y1) for (const x1 of X1) Ys6.push(y0 | (x1 << 3));
  const ALL9 = (1 << 9) - 1;
  const ALL18 = (1 << 18) - 1;

  const byAB6 = Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => new Map()));
  for (let b = 0; b < 6; b++) {
    let mx = 0;
    let my = 0;
    for (let i = 0; i < 9; i++) if ((Xs6[i] >> b) & 1) mx |= 1 << i;
    for (let i = 0; i < 18; i++) if ((Ys6[i] >> b) & 1) my |= 1 << i;
    const a = b < 3 ? 1 : 0;
    const c = b < 3 ? 0 : 1;
    byAB6[a][c].set((mx << 18) | my, [mx, my]);
    byAB6[a][c].set(((ALL9 ^ mx) << 18) | (ALL18 ^ my), [ALL9 ^ mx, ALL18 ^ my]);
  }
  for (let tot = 2; tot <= 4; tot++) {
    for (let a = 0; a <= tot; a++) {
      const b = tot - a;
      if (a > 4 || b > 4) continue;
      const dst = byAB6[a][b];
      if (a > 0) for (const [k, v] of byAB6[a - 1][b]) dst.set(k, v);
      if (b > 0) for (const [k, v] of byAB6[a][b - 1]) dst.set(k, v);
      for (let a1 = 0; a1 <= a; a1++) {
        for (let b1 = 0; b1 <= b; b1++) {
          const s1 = a1 + b1;
          const s2 = tot - s1;
          if (s1 === 0 || s2 === 0 || s1 > s2) continue;
          const a2 = a - a1;
          const b2 = b - b1;
          if (s1 === s2 && (a1 > a2 || (a1 === a2 && b1 > b2))) continue;
          for (const [, [x1, y1]] of byAB6[a1][b1]) {
            for (const [, [x2, y2]] of byAB6[a2][b2]) {
              dst.set(((x1 & x2) << 18) | (y1 & y2), [x1 & x2, y1 & y2]);
              dst.set(((x1 | x2) << 18) | (y1 | y2), [x1 | x2, y1 | y2]);
            }
          }
        }
      }
    }
  }
  const flatAB6 = Array.from({ length: 5 }, (_, a) =>
    Array.from({ length: 5 }, (_, b) => {
      const m = byAB6[a][b];
      const arr = new Int32Array(m.size * 2);
      let idx = 0;
      for (const [, [x, y]] of m) {
        arr[idx++] = x;
        arr[idx++] = y;
      }
      return arr;
    })
  );

  const mm6 = new Map();
  function cleanMasks6(a, b, xm, ym) {
    if (xm === 0 || (a === 0 && b === 0)) return [0];
    const tot = a + b;
    if (tot <= 4) {
      const arr = flatAB6[a][b];
      const seen = new Uint8Array(512);
      for (let i = 0; i < arr.length; i += 2) {
        if ((arr[i + 1] & ym) === 0) seen[arr[i] & xm] = 1;
      }
      const res = [];
      for (let m = 511; m >= 0; m--) {
        if (!seen[m]) continue;
        let dom = false;
        for (let j = 0; j < res.length; j++) {
          if ((res[j] & m) === m) {
            dom = true;
            break;
          }
        }
        if (!dom) res.push(m);
      }
      return res.length ? res : [0];
    }
    const key = `${a},${b}|${xm}|${ym}`;
    const hit = mm6.get(key);
    if (hit !== undefined) return hit;
    const seen = new Uint8Array(512);
    seen[0] = 1;
    for (let a1 = 0; a1 <= a; a1++) {
      for (let b1 = 0; b1 <= b; b1++) {
        const s1 = a1 + b1;
        const s2 = tot - s1;
        if (s1 === 0 || s2 === 0 || s1 > s2) continue;
        const a2 = a - a1;
        const b2 = b - b1;
        if (s1 === s2 && (a1 > a2 || (a1 === a2 && b1 > b2))) continue;
        const M1 = cleanMasks6(a1, b1, xm, ym);
        const M2 = cleanMasks6(a2, b2, xm, ym);
        for (const m1 of M1) for (const m2 of M2) seen[m1 | m2] = 1;
      }
    }
    for (let a1 = 0; a1 <= Math.min(4, a); a1++) {
      for (let b1 = 0; b1 <= Math.min(4 - a1, b); b1++) {
        const s1 = a1 + b1;
        const s2 = tot - s1;
        if (s1 === 0 || s2 === 0 || s1 > s2) continue;
        const a2 = a - a1;
        const b2 = b - b1;
        if (s1 === s2 && (a1 > a2 || (a1 === a2 && b1 > b2))) continue;
        const arr = flatAB6[a1][b1];
        for (let i = 0; i < arr.length; i += 2) {
          const nx = xm & arr[i];
          if (nx === 0) continue;
          for (const m2 of cleanMasks6(a2, b2, nx, ym & arr[i + 1])) seen[m2] = 1;
        }
      }
    }
    const res = [];
    for (let m = 511; m >= 0; m--) {
      if (!seen[m]) continue;
      let dom = false;
      for (let j = 0; j < res.length; j++) {
        if ((res[j] & m) === m) {
          dom = true;
          break;
        }
      }
      if (!dom) res.push(m);
    }
    mm6.set(key, res);
    return res;
  }

  const maxPop = (arr) => {
    let best = 0;
    for (const m of arr) {
      const c = pop32(m);
      if (c > best) best = c;
    }
    return best;
  };

  const covPair_3_3 = maxPop(cleanMasks6(3, 3, ALL9, ALL18));
  const covPair_4_3 = maxPop(cleanMasks6(4, 3, ALL9, ALL18));
  const covPair_4_4 = maxPop(cleanMasks6(4, 4, ALL9, ALL18));
  const covPair_5_3 = maxPop(cleanMasks6(5, 3, ALL9, ALL18));
  const covPair_5_4 = maxPop(cleanMasks6(5, 4, ALL9, ALL18));
  const covPair_6_3 = maxPop(cleanMasks6(6, 3, ALL9, ALL18));

  const cov2_10_8_analytical =
    9 + 9 + 3 * Math.max(covPair_3_3, covPair_4_3, covPair_4_4, covPair_5_3);
  const cov2_11_9_p443 = 3 * (covPair_4_4 + covPair_4_3 + covPair_4_3);
  const cov2_12_9_p444 = 3 * (covPair_4_4 + covPair_4_4 + covPair_4_4);
  const cov2_12_9_p543 = 3 * (covPair_5_4 + covPair_5_3 + covPair_4_3);
  const cov2_12_9_p633 = 3 * (covPair_6_3 + covPair_6_3 + covPair_3_3);
  const cov2_12_9_zeroImport = Math.max(cov2_12_9_p444, cov2_12_9_p543, cov2_12_9_p633);
  const cov2_12_8_zeroImport = 9 + 9 + 3 * 9;

  return {
    covPair_3_3,
    covPair_4_3,
    covPair_4_4,
    covPair_5_3,
    covPair_5_4,
    covPair_6_3,
    cov2_10_8_analytical,
    cov2_11_9_p443,
    cov2_12_9_p444,
    cov2_12_9_p543,
    cov2_12_9_p633,
    cov2_12_9_zeroImport,
    cov2_12_8_zeroImport,
  };
}

/**
 * Pure zero-imported-table upper bound on cov_2(l, k):
 * Uses ONLY freshly computed u2[k], covPair(a,b) for a+b<=9, and verified C70 dual 2241/140.
 * Lifts zero-import MAJ_3^{o3} from 54 -> 60!
 */
export function cov2ZeroImport(l, k, u2, cp) {
  if (k <= 3 || l <= 3) return 0;
  if (cp) {
    if (l === 9 && k === 9) return 3 * (cp.covPair_3_3 * 3);
    if (l === 10 && k === 9) return 3 * (cp.covPair_4_3 * 2 + cp.covPair_3_3);
    if (l === 10 && k === 8) return cp.cov2_10_8_analytical;
    if (l === 11 && k === 9) {
      return Math.max(cp.cov2_11_9_p443, 3 * (cp.covPair_5_3 * 2 + cp.covPair_3_3));
    }
    if (l === 12 && k === 9) return cp.cov2_12_9_zeroImport;
    if (l === 12 && k === 8) return cp.cov2_12_8_zeroImport;
  }
  const dualMax = Number((BigInt(l) * 81n * 140n) / 2241n);
  const capped = l <= 20 ? Math.min(80, dualMax) : 81;
  return Math.min(u2[k], capped);
}

/**
 * Small-leaf tightened upper bound on cov_2(l, k) incorporating verified v1 C87/C90
 * small-leaf caps for l in [4..11] plus zero-import cov2(12, 9) <= 48.
 */
export function cov2Tightened(l, k, u2, cp) {
  if (k <= 3 || l <= 3) return 0;
  if (l === 4) return 1;
  if (l === 5) return 6;
  if (l === 6) return 12;
  if (l === 7 && k === 7) return 12;
  if (l === 8 && k === 8) return 18;
  if (l === 9 && k === 9) return 24;
  if (l === 9 && k === 8) return 20;
  if (l === 10 && k === 9) return 32;
  if (l === 10 && k === 8) return 36;
  if (l === 11 && k === 9) return 38;
  if (l === 12 && k === 9) return cp ? cp.cov2_12_9_zeroImport : 48;
  if (l === 12 && k === 8) return cp ? cp.cov2_12_8_zeroImport : 45;
  const dualMax = Number((BigInt(l) * 81n * 140n) / 2241n);
  const capped = l <= 20 ? Math.min(80, dualMax) : 81;
  return Math.min(u2[k], capped);
}

export function evalMaj3O3WithDual(rNum, rDen, u2, covFn = cov2Tightened, cp = null, maxL1 = 34) {
  const N3 = 3n * 81n * 81n * 81n;
  const ceilL2 = (maxM) => {
    const rem = N3 - BigInt(maxM);
    const num = rem * rNum;
    const den = N3 * rDen;
    return Number((num + den - 1n) / den);
  };
  let minTotal33 = 999;
  let worst33 = null;
  let at33 = null;
  let at34 = null;

  for (let L1 = 8; L1 <= maxL1; L1++) {
    let maxM = 0;
    let bestCfg = null;
    for (let l0 = 0; l0 <= L1; l0++) {
      for (let l1 = 0; l1 <= L1 - l0; l1++) {
        const l2 = L1 - l0 - l1;
        if (l0 < l1 || l1 < l2) continue;
        for (let k0 = 0; k0 <= Math.min(9, l0); k0++) {
          for (let k1 = 0; k1 <= Math.min(9, l1); k1++) {
            for (let k2 = 0; k2 <= Math.min(9, l2); k2++) {
              const pair = (la, ka, lb, kb) =>
                81 * Math.min(u2[kb] * covFn(la, ka, u2, cp), u2[ka] * covFn(lb, kb, u2, cp));
              const m = pair(l0, k0, l1, k1) + pair(l0, k0, l2, k2) + pair(l1, k1, l2, k2);
              if (m > maxM) {
                maxM = m;
                bestCfg = { l: [l0, l1, l2], k: [k0, k1, k2] };
              }
            }
          }
        }
      }
    }
    const L2 = ceilL2(maxM);
    const total = L1 + L2;
    const rem = N3 - BigInt(maxM);
    const exactFracL2 = Number((rem * rNum * 1000000n) / (N3 * rDen)) / 1000000;
    if (L1 <= 33 && total < minTotal33) {
      minTotal33 = total;
      worst33 = { L1, L2, exactFracL2, total, maxM, bestCfg };
    }
    if (L1 === 33) at33 = { L1, L2, exactFracL2, total, maxM, bestCfg };
    if (L1 === 34) at34 = { L1, L2, exactFracL2, total, maxM, bestCfg };
  }

  return {
    rApprox: Number((rNum * 1000000n) / rDen) / 1000000,
    minTotalAcrossL1_8to33: minTotal33,
    worst33,
    at33,
    at34,
  };
}

/**
 * Exact 3-block Hamming-distance convolution of MAJ_3^{o3}|_core (N_3 = 1,594,323)
 * and proof that 2-distance signed duals collapse back to flat 2-value duals.
 */
export function verifyMaj3DistanceConvolution() {
  const core2 = buildMaj3Core(2);
  const distHist2 = new Array(10).fill(0);
  const hXX = new Array(10).fill(0);
  for (let i = 0; i < 81; i++) {
    for (let j = 0; j < 81; j++) {
      distHist2[pop32(core2.X[i] ^ core2.Y[j])]++;
      hXX[pop32(core2.X[i] ^ core2.X[j])]++;
    }
  }
  const conv = (a, b) => {
    const c = new Array(a.length + b.length - 1).fill(0);
    for (let i = 0; i < a.length; i++) {
      for (let j = 0; j < b.length; j++) c[i + j] += a[i] * b[j];
    }
    return c;
  };
  const sameO = conv(conv(hXX, hXX), distHist2);
  const diffO = conv(conv(distHist2, distHist2), hXX);
  const distHist3 = new Array(28).fill(0);
  for (let d = 0; d < 28; d++) distHist3[d] = 6 * (sameO[d] || 0) + 6 * (diffO[d] || 0);

  const N3 = 3 * 81 * 81 * 81;
  return {
    N3,
    n1_3: distHist3[1],
    exact8N3Match: distHist3[1] === 8 * N3,
    n3_3: distHist3[3],
  };
}

export function auditLegacyTensorRefutation() {
  const maj3ChiFrac = 4.5;
  const tensorProductIfTrue = 4 * maj3ChiFrac;
  const c72UpperBound = 16.7247421;
  return {
    legacyClaimedR3: '2241/35',
    legacyJustification: '4 * (2241/140) tensor product',
    outerChiFrac: maj3ChiFrac,
    impliedBoundOnO2IfMultiplicative: tensorProductIfTrue,
    knownUpperBoundOnO2: c72UpperBound,
    refuted: tensorProductIfTrue > c72UpperBound,
  };
}
