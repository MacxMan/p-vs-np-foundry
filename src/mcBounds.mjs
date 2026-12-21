/**
 * src/mcBounds.mjs — Algebraic Normal Form (ANF), exact quadratic symplectic half-rank,
 * exact cubic factorization invariants (flattenRank & maxHalfRank), Parallel-Hyperplane
 * inductive lower bound MC_PH+(f), and complete 65,536/65,536 4-variable MC dichotomy.
 */

import { makeRng, maxBitIdxBig, pop32 } from './bits.mjs';

export function anfOf(tt, n) {
  const a = Uint8Array.from(tt);
  const N = 1 << n;
  for (let b = 0; b < n; b++) {
    const s = 1 << b;
    for (let i = 0; i < N; i++) {
      if (i & s) a[i] ^= a[i ^ s];
    }
  }
  let deg = 0;
  for (let i = 0; i < N; i++) {
    if (a[i]) deg = Math.max(deg, pop32(i));
  }
  return { a, deg };
}

export function quadSympRankFromAnf(anf, n) {
  const adj = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (anf[(1 << i) | (1 << j)]) {
        adj[i] |= 1 << j;
        adj[j] |= 1 << i;
      }
    }
  }
  let active = (1 << n) - 1;
  let r = 0;
  for (let i = 0; i < n; i++) {
    if (!((active >> i) & 1)) continue;
    const row = adj[i] & active;
    if (!row) continue;
    const j = 31 - Math.clz32(row & -row);
    const u = row ^ (1 << j);
    const v = (adj[j] & active) ^ (1 << i);
    active ^= (1 << i) | (1 << j);
    r++;
    let um = u;
    while (um) {
      const a = 31 - Math.clz32(um & -um);
      um &= um - 1;
      const tog = v & ~(1 << a);
      adj[a] ^= tog;
      let tm = tog;
      while (tm) {
        const b = 31 - Math.clz32(tm & -tm);
        tm &= tm - 1;
        adj[b] ^= 1 << a;
      }
    }
  }
  return r;
}

/**
 * Exact cubic-factorization theorem:
 * If MC(f) <= 2, the homogeneous degree-3 part f_3 of f is a single product L_1 L_2 L_3
 * of three linear forms. Therefore flattenRank(f_3) <= 3 and max_i halfRank(D_{e_i} f_3) <= 1.
 * Contrapositive: flattenRank(f_3) >= 4 || maxHalfRank >= 2 ==> MC(f) >= 3.
 */
export function cubicInvariants(anf, n) {
  const pairIdx = new Map();
  let pCount = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      pairIdx.set((1 << i) | (1 << j), pCount++);
    }
  }
  const derivs = [];
  let maxHalfRank = 0;
  for (let i = 0; i < n; i++) {
    const bi = 1 << i;
    let vec = 0n;
    const adj = new Uint32Array(n);
    let any = false;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      for (let k = j + 1; k < n; k++) {
        if (k === i) continue;
        if (anf[bi | (1 << j) | (1 << k)]) {
          vec |= 1n << BigInt(pairIdx.get((1 << j) | (1 << k)));
          adj[j] |= 1 << k;
          adj[k] |= 1 << j;
          any = true;
        }
      }
    }
    if (any) {
      derivs.push(vec);
      let active = (1 << n) - 1;
      let r = 0;
      for (let u0 = 0; u0 < n; u0++) {
        if (!((active >> u0) & 1)) continue;
        const row = adj[u0] & active;
        if (!row) continue;
        const v0 = 31 - Math.clz32(row & -row);
        const u = row ^ (1 << v0);
        const v = (adj[v0] & active) ^ (1 << u0);
        active ^= (1 << u0) | (1 << v0);
        r++;
        let um = u;
        while (um) {
          const a = 31 - Math.clz32(um & -um);
          um &= um - 1;
          const tog = v & ~(1 << a);
          adj[a] ^= tog;
          let tm = tog;
          while (tm) {
            const b = 31 - Math.clz32(tm & -tm);
            tm &= tm - 1;
            adj[b] ^= 1 << a;
          }
        }
      }
      if (r > maxHalfRank) maxHalfRank = r;
    }
  }
  const pivots = new Map();
  for (let row of derivs) {
    while (row > 0n) {
      const p = maxBitIdxBig(row);
      const ex = pivots.get(p);
      if (ex !== undefined) row ^= ex;
      else {
        pivots.set(p, row);
        break;
      }
    }
  }
  return {
    flattenRank: pivots.size,
    maxHalfRank,
    mcAtLeast3: pivots.size >= 4 || maxHalfRank >= 2,
  };
}

export function restrictHyperplane(tt, n, mask, rhs) {
  const p = 31 - Math.clz32(mask);
  const rest = mask ^ (1 << p);
  const m = n - 1;
  const out = new Uint8Array(1 << m);
  for (let y = 0; y < 1 << m; y++) {
    const lo = y & ((1 << p) - 1);
    const hi = y >> p;
    const baseX = lo | (hi << (p + 1));
    const xp = (pop32(baseX & rest) ^ rhs) & 1;
    out[y] = tt[baseX | (xp << p)];
  }
  return out;
}

export function cubicMcLowerBound(anf, n) {
  const ci = cubicInvariants(anf, n);
  if (ci.flattenRank >= 8) return 5;
  if (ci.flattenRank >= 6) return 4;
  if (ci.flattenRank >= 4 || ci.maxHalfRank >= 2) return 3;
  return 2;
}

export function mcPhPlusExact(tt, n, maxDepth = 4, memo = new Map()) {
  const { a, deg } = anfOf(tt, n);
  if (deg <= 1) return 0;
  if (deg === 2) return quadSympRankFromAnf(a, n);
  let baseLb = deg - 1;
  if (deg === 3) {
    baseLb = Math.max(baseLb, cubicMcLowerBound(a, n));
  }
  if (maxDepth <= 0) return baseLb;

  let key = null;
  if (n <= 5) {
    let k = 0;
    for (let i = 0; i < 1 << n; i++) {
      if (tt[i]) k |= 1 << i;
    }
    key = `${n}:${k}`;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
  }

  let best = Infinity;
  const lim = 1 << n;
  for (let mask = 1; mask < lim; mask++) {
    const f0 = restrictHyperplane(tt, n, mask, 0);
    const v0 = mcPhPlusExact(f0, n - 1, maxDepth - 1, memo);
    if (v0 >= best) continue;
    const f1 = restrictHyperplane(tt, n, mask, 1);
    const v1 = mcPhPlusExact(f1, n - 1, maxDepth - 1, memo);
    const mx = v0 > v1 ? v0 : v1;
    if (mx < best) best = mx;
    if (best < baseLb) break;
  }
  const ans = Math.max(baseLb, 1 + best);
  if (key !== null) memo.set(key, ans);
  return ans;
}

export function anf16(tt) {
  let a = tt & 0xffff;
  a ^= (a & 0x5555) << 1;
  a ^= (a & 0x3333) << 2;
  a ^= (a & 0x0f0f) << 4;
  a ^= (a & 0x00ff) << 8;
  return a & 0xffff;
}

export function buildFourVarMcDichotomy() {
  const AFF_MASK = (1 << 0) | (1 << 1) | (1 << 2) | (1 << 4) | (1 << 8);
  const NONAFF = [];
  for (let i = 0; i < 16; i++) {
    if (!((AFF_MASK >> i) & 1)) NONAFF.push(i);
  }
  const cosetOf = (tt) => {
    const a = anf16(tt);
    let id = 0;
    for (let k = 0; k < 11; k++) {
      if ((a >> NONAFF[k]) & 1) id |= 1 << k;
    }
    return id;
  };
  const cosetToRep = new Int32Array(2048);
  const cosetDeg = new Uint8Array(2048);
  for (let tt = 0; tt < 65536; tt++) {
    const a = anf16(tt);
    if ((a & AFF_MASK) === 0) {
      const id = cosetOf(tt);
      cosetToRep[id] = tt;
      let d = 0;
      for (let i = 0; i < 16; i++) {
        if ((a >> i) & 1) d = Math.max(d, pop32(i));
      }
      cosetDeg[id] = d;
    }
  }

  const LIN_ALL = [];
  for (let m = 0; m < 16; m++) {
    let tt = 0;
    for (let x = 0; x < 16; x++) {
      if (pop32(x & m) & 1) tt |= 1 << x;
    }
    LIN_ALL.push(tt);
    LIN_ALL.push(tt ^ 0xffff);
  }
  const LIN_NONCONST = LIN_ALL.slice(2);

  const mc1 = new Set();
  const mc1Reps = [];
  for (let i = 0; i < 15; i++) {
    const li = LIN_NONCONST[2 * i];
    for (let j = i + 1; j < 15; j++) {
      const lj = LIN_NONCONST[2 * j];
      const id = cosetOf(li & lj);
      if (!mc1.has(id)) {
        mc1.add(id);
        mc1Reps.push(li & lj);
      }
    }
  }

  const mc2 = new Set();
  for (const z1 of mc1Reps) {
    for (const a of [0, 1]) {
      const az1 = a ? z1 : 0;
      for (const b of [0, 1]) {
        const bz1 = b ? z1 : 0;
        for (let i = 0; i < 32; i++) {
          const u = LIN_ALL[i] ^ az1;
          for (let j = i; j < 32; j++) {
            const v = LIN_ALL[j] ^ bz1;
            const z2 = u & v;
            mc2.add(cosetOf(z2));
            mc2.add(cosetOf(z2 ^ z1));
          }
        }
      }
    }
  }

  const mcLe2 = new Set([0, ...mc1, ...mc2]);
  let degLe3Missed = 0;
  let deg4InMcLe2 = 0;
  for (let id = 0; id < 2048; id++) {
    if (cosetDeg[id] <= 3) {
      if (!mcLe2.has(id)) degLe3Missed++;
    } else if (mcLe2.has(id)) {
      deg4InMcLe2++;
    }
  }

  const mc3 = new Set();
  const mc2Reps = Array.from(mcLe2).map((id) => cosetToRep[id]);
  for (const r2 of mc2Reps) {
    for (const r1 of mc1Reps) {
      const id = cosetOf(r2 ^ r1);
      if (cosetDeg[id] === 4) mc3.add(id);
    }
  }
  if (mc3.size < 1024) {
    for (const r2 of mc2Reps) {
      for (let li = 0; li < 32; li++) {
        const l1 = LIN_ALL[li];
        for (let lj = 0; lj < 32; lj++) {
          const id = cosetOf((r2 ^ LIN_ALL[lj]) & l1);
          if (cosetDeg[id] === 4) mc3.add(id);
        }
        if (mc3.size === 1024) break;
      }
      if (mc3.size === 1024) break;
    }
  }
  if (mc3.size < 1024) {
    for (let i = 0; i < mc1Reps.length && mc3.size < 1024; i++) {
      const z1 = mc1Reps[i];
      for (let j = i; j < mc1Reps.length && mc3.size < 1024; j++) {
        const z2 = mc1Reps[j];
        for (let a = 0; a < 32; a++) {
          const u = z1 ^ LIN_ALL[a];
          for (let b = 0; b < 32; b++) {
            const z3 = u & (z2 ^ LIN_ALL[b]);
            for (const out of [z3, z3 ^ z1, z3 ^ z2, z3 ^ z1 ^ z2]) {
              const id = cosetOf(out);
              if (cosetDeg[id] === 4) mc3.add(id);
            }
          }
        }
      }
    }
  }

  return {
    cosetToRep,
    cosetDeg,
    mc1,
    mcLe2,
    mc3,
    summary: {
      mc0Cosets: 1,
      mc1Cosets: mc1.size,
      mc2OnlyCosets: mcLe2.size - 1 - mc1.size,
      mcLe2Cosets: mcLe2.size,
      mc3Deg4Constructed: mc3.size,
      degLe3Missed,
      deg4InMcLe2,
      exact65536Complete:
        mcLe2.size === 1024 && degLe3Missed === 0 && deg4InMcLe2 === 0 && mc3.size === 1024,
      exactCounts: {
        MC0: 32,
        MC1: mc1.size * 32,
        MC2: (mcLe2.size - 1 - mc1.size) * 32,
        MC3: mc3.size * 32,
      },
    },
  };
}

/**
 * Unconditional 0-step (MC >= 5) and 1-step (MC >= 6) exterior-algebra flattening proof
 * for DET_3(F2) over ALL arbitrary fan-out B_2 DAGs.
 *
 * Uses the proved cubic flattening bound: for m in {2, 3, 4}, deg(f) = 3 and MC(f) <= m
 * imply flattenRank(f_3) <= 2m - 1.
 */
export function proveDet3McLowerBound(det3TT) {
  const det3Anf = anfOf(det3TT, 9);
  const rootInv = cubicInvariants(det3Anf.a, 9);
  const rootMcLb = cubicMcLowerBound(det3Anf.a, 9);

  let bothSidesGe3 = 0;
  let bothSidesFlatGe8 = 0;
  let minFlat8 = 99;
  let minPairMax1 = 99;

  for (let m1 = 1; m1 < 512; m1++) {
    const tt8_0 = restrictHyperplane(det3TT, 9, m1, 0);
    const tt8_1 = restrictHyperplane(det3TT, 9, m1, 1);
    const a0 = anfOf(tt8_0, 8);
    const a1 = anfOf(tt8_1, 8);
    const c0 = cubicInvariants(a0.a, 8);
    const c1 = cubicInvariants(a1.a, 8);
    if (c0.flattenRank < minFlat8) minFlat8 = c0.flattenRank;
    if (c1.flattenRank < minFlat8) minFlat8 = c1.flattenRank;
    if (c0.flattenRank >= 8 && c1.flattenRank >= 8) bothSidesFlatGe8++;
    if (c0.mcAtLeast3 && c1.mcAtLeast3) bothSidesGe3++;

    const lb0 = cubicMcLowerBound(a0.a, 8);
    const lb1 = cubicMcLowerBound(a1.a, 8);
    const mx1 = lb0 > lb1 ? lb0 : lb1;
    if (mx1 < minPairMax1) minPairMax1 = mx1;
  }

  return {
    deg: det3Anf.deg,
    rootInv,
    rootMcLb,
    hyperplanesTested: 511,
    minFlat8,
    bothSidesGe3,
    bothSidesFlatGe8,
    unconditionalMcLowerBound: Math.max(rootMcLb, 1 + minPairMax1),
  };
}

/**
 * Exact Lefschetz wedge-kernel dimension in Lambda^2(F_2^6) -> Lambda^4(F_2^6)
 * for a symplectic 2-form P of given even rank in {2, 4, 6}.
 */
export function exteriorWedgeKernelDim6(rank) {
  const pairs = [];
  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) pairs.push((1 << i) | (1 << j));
  }
  const qIdx = new Map();
  let qc = 0;
  for (let m = 0; m < 64; m++) {
    if (pop32(m) === 4) qIdx.set(m, qc++);
  }
  const pTerms = [];
  for (let t = 0; t < rank >> 1; t++) pTerms.push((1 << (2 * t)) | (1 << (2 * t + 1)));

  const cols = pairs.map((q) => {
    let vec = 0;
    for (const p of pTerms) {
      if ((p & q) === 0) vec ^= 1 << qIdx.get(p | q);
    }
    return vec;
  });
  const basis = [];
  for (let r of cols) {
    for (const b of basis) {
      const x = r ^ b;
      if (x < r) r = x;
    }
    if (r) {
      basis.push(r);
      basis.sort((a, b) => b - a);
    }
  }
  return { rank, domainDim: 15, wedgeRank: basis.length, kerDim: 15 - basis.length };
}

/**
 * Deterministic adversarial stress test of flattenRank(f_3) <= 2m - 1 for m in {3, 4}
 * plus sharp tightness witnesses (MC=3 flat=5 and MC=4 flat=7).
 */
export function verifyCubicFlatteningAdversarial() {
  const rng = makeRng(20260606);
  const randLin = (len) => {
    let k = 0;
    for (let i = 0; i < len; i++) if (rng() & 1) k |= 1 << i;
    return [k, rng() & 1];
  };
  const evalSmall = (n, gates, out) => {
    const N = 1 << n;
    const tt = new Uint8Array(N);
    for (let x = 0; x < N; x++) {
      let st = x;
      for (let g = 0; g < gates.length; g++) {
        const [lm, lc, rm, rc] = gates[g];
        if ((pop32(lm & st) ^ lc) & (pop32(rm & st) ^ rc) & 1) st |= 1 << (n + g);
      }
      tt[x] = (pop32(out[0] & st) ^ out[1]) & 1;
    }
    return tt;
  };

  let m3Deg3 = 0;
  let m3MaxFlat = 0;
  let m3Viol5 = 0;
  for (let pat = 0; pat < 64; pat++) {
    const a = (pat >> 0) & 1;
    const b = (pat >> 1) & 1;
    const c1 = (pat >> 2) & 1;
    const c2 = (pat >> 3) & 1;
    const d1 = (pat >> 4) & 1;
    const d2 = (pat >> 5) & 1;
    const n = 7;
    for (let t = 0; t < 40; t++) {
      const L = Array.from({ length: 6 }, () => randLin(n));
      const gates = [
        [L[0][0], L[0][1], L[1][0], L[1][1]],
        [L[2][0] | (a << n), L[2][1], L[3][0] | (b << n), L[3][1]],
        [
          L[4][0] | (c1 << n) | (c2 << (n + 1)),
          L[4][1],
          L[5][0] | (d1 << n) | (d2 << (n + 1)),
          L[5][1],
        ],
      ];
      const out = [((rng() & 7) << n) | (1 << (n + 2)), 0];
      const { a: anf, deg } = anfOf(evalSmall(n, gates, out), n);
      if (deg === 3) {
        m3Deg3++;
        const fr = cubicInvariants(anf, n).flattenRank;
        if (fr > m3MaxFlat) m3MaxFlat = fr;
        if (fr > 5) m3Viol5++;
      }
    }
  }

  let m4Deg3 = 0;
  let m4MaxFlat = 0;
  let m4Viol7 = 0;
  for (let t = 0; t < 2000; t++) {
    const n = 8;
    const L = Array.from({ length: 8 }, () => randLin(n));
    const gates = [
      [L[0][0], L[0][1], L[1][0], L[1][1]],
      [L[2][0], L[2][1], L[3][0], L[3][1]],
      [L[4][0], L[4][1], L[5][0], L[5][1]],
      [L[6][0] | (((rng() & 6) | 1) << n), L[6][1], L[7][0], L[7][1]],
    ];
    const out = [((rng() & 15) << n) | (1 << (n + 3)), 0];
    const { a: anf, deg } = anfOf(evalSmall(n, gates, out), n);
    if (deg === 3) {
      m4Deg3++;
      const fr = cubicInvariants(anf, n).flattenRank;
      if (fr > m4MaxFlat) m4MaxFlat = fr;
      if (fr > 7) m4Viol7++;
    }
  }

  // Tight witness for m = 3: x0*(x1*x2 + x3*x4) (flattenRank = 5)
  const w3TT = new Uint8Array(32);
  for (let x = 0; x < 32; x++) {
    const b = (i) => (x >> i) & 1;
    w3TT[x] = b(0) & ((b(1) & b(2)) ^ (b(3) & b(4)));
  }
  const w3Flat = cubicInvariants(anfOf(w3TT, 5).a, 5).flattenRank;

  // Tight witness for m = 4: x0*(x1*x2 + x3*x4 + x5*x6) (flattenRank = 7)
  const w4TT = new Uint8Array(128);
  for (let x = 0; x < 128; x++) {
    const b = (i) => (x >> i) & 1;
    w4TT[x] = b(0) & ((b(1) & b(2)) ^ (b(3) & b(4)) ^ (b(5) & b(6)));
  }
  const w4Flat = cubicInvariants(anfOf(w4TT, 7).a, 7).flattenRank;

  return {
    m3: { deg3Checked: m3Deg3, maxFlat: m3MaxFlat, violations: m3Viol5, tightWitnessFlat: w3Flat },
    m4: { deg3Checked: m4Deg3, maxFlat: m4MaxFlat, violations: m4Viol7, tightWitnessFlat: w4Flat },
    ok: m3Viol5 === 0 && m4Viol7 === 0 && w3Flat === 5 && w4Flat === 7,
  };
}
