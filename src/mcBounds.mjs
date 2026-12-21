/**
 * src/mcBounds.mjs — Algebraic Normal Form (ANF), exact quadratic symplectic half-rank,
 * exact cubic factorization invariants (flattenRank & maxHalfRank), Parallel-Hyperplane
 * inductive lower bound MC_PH+(f), and complete 65,536/65,536 4-variable MC dichotomy.
 */

import { maxBitIdxBig, pop32 } from './bits.mjs';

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

export function mcPhPlusExact(tt, n, maxDepth = 4, memo = new Map()) {
  const { a, deg } = anfOf(tt, n);
  if (deg <= 1) return 0;
  if (deg === 2) return quadSympRankFromAnf(a, n);
  let baseLb = deg - 1;
  if (deg === 3 && cubicInvariants(a, n).mcAtLeast3) {
    baseLb = 3;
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
 * Unconditional 1-step (MC >= 4) and 2-step (MC >= 5) parallel-hyperplane proof
 * for DET_3(F2) over ALL arbitrary fan-out B_2 DAGs.
 */
export function proveDet3McLowerBound(det3TT) {
  const baseLb = (tt, n) => {
    const { a, deg } = anfOf(tt, n);
    if (deg <= 1) return 0;
    if (deg === 2) return quadSympRankFromAnf(a, n);
    if (deg === 3) return cubicInvariants(a, n).mcAtLeast3 ? 3 : 2;
    return deg - 1;
  };

  const det3Anf = anfOf(det3TT, 9);
  const rootInv = cubicInvariants(det3Anf.a, 9);

  let bothSidesGe3 = 0;
  let minPairMax1 = 99;
  let oneSideGe4 = 0;
  let neitherGe4 = 0;
  let minPairMax2 = 99;

  for (let m1 = 1; m1 < 512; m1++) {
    const tt8_0 = restrictHyperplane(det3TT, 9, m1, 0);
    const tt8_1 = restrictHyperplane(det3TT, 9, m1, 1);
    const b0 = baseLb(tt8_0, 8);
    const b1 = baseLb(tt8_1, 8);
    if (b0 >= 3 && b1 >= 3) bothSidesGe3++;
    const mx1 = b0 > b1 ? b0 : b1;
    if (mx1 < minPairMax1) minPairMax1 = mx1;

    // 2-step bound: max(lb1Step(tt8_0), lb1Step(tt8_1))
    let pairMax2 = 0;
    for (const [tt8, b8] of [
      [tt8_0, b0],
      [tt8_1, b1],
    ]) {
      let best8 = 99;
      for (let m2 = 1; m2 < 256; m2++) {
        const v0 = baseLb(restrictHyperplane(tt8, 8, m2, 0), 7);
        if (v0 >= best8) continue;
        const v1 = baseLb(restrictHyperplane(tt8, 8, m2, 1), 7);
        const mx = v0 > v1 ? v0 : v1;
        if (mx < best8) best8 = mx;
        if (best8 <= 2) break;
      }
      const lb8 = Math.max(b8, 1 + best8);
      if (lb8 > pairMax2) pairMax2 = lb8;
    }
    if (pairMax2 < minPairMax2) minPairMax2 = pairMax2;
    if (pairMax2 >= 4) oneSideGe4++;
    else neitherGe4++;
  }

  return {
    deg: det3Anf.deg,
    rootInv,
    hyperplanesTested: 511,
    oneStep: {
      bothSidesGe3,
      unconditionalMcLowerBound: 1 + minPairMax1,
    },
    twoStep: {
      oneSideGe4,
      neitherGe4,
      unconditionalMcLowerBound: 1 + minPairMax2,
    },
  };
}
