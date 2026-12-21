/**
 * src/quadricPortal.mjs — Cross-domain degree-closed Quadric-Portal cubic exponential-sum
 * solver (adapted from the-lab seamCollapse.ts) for exact B_2 #SAT via Dual-Lagrange cubics.
 */

import { bitIdxBig } from './bits.mjs';
import { compactCircuit } from './circuits.mjs';

export function makeCubicPoly(n, c0, L, Q, T) {
  const LOut = Uint8Array.from(L, (x) => x & 1);
  const QOut = new Uint8Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if ((Q[i * n + j] ^ Q[j * n + i]) & 1) QOut[i * n + j] = 1;
    }
  }
  const tMap = new Map();
  for (const [a0, b0, c0t] of T) {
    let a = a0;
    let b = b0;
    let c = c0t;
    if (a === b && b === c) {
      LOut[a] ^= 1;
      continue;
    }
    if (a === b) {
      QOut[Math.min(a, c) * n + Math.max(a, c)] ^= 1;
      continue;
    }
    if (a === c) {
      QOut[Math.min(a, b) * n + Math.max(a, b)] ^= 1;
      continue;
    }
    if (b === c) {
      QOut[Math.min(a, b) * n + Math.max(a, b)] ^= 1;
      continue;
    }
    if (a > b) [a, b] = [b, a];
    if (b > c) [b, c] = [c, b];
    if (a > b) [a, b] = [b, a];
    const key = (a * 1024 + b) * 1024 + c;
    if (tMap.has(key)) tMap.delete(key);
    else tMap.set(key, [a, b, c]);
  }
  const TOut = Array.from(tMap.values()).sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  return { n, c0: c0 & 1, L: LOut, Q: QOut, T: TOut };
}

export function circuitToDualCubic(circ) {
  const cc = compactCircuit(circ);
  const { n, mInt, intGates, termGates, outLin, outConst } = cc;
  const Ntot = n + 2 * mInt;
  let c0 = outConst;
  const L = new Uint8Array(Ntot);
  const Q = new Uint8Array(Ntot * Ntot);
  const T = [];
  const toggleQ = (u, v) => {
    if (u === v) L[u] ^= 1;
    else if (u < v) Q[u * Ntot + v] ^= 1;
    else Q[v * Ntot + u] ^= 1;
  };
  for (let i = 0; i < n + mInt; i++) {
    if ((outLin >> BigInt(i)) & 1n) L[i] ^= 1;
  }
  const bitsOf = (m) => {
    const a = [];
    let v = m;
    while (v > 0n) {
      const lb = v & -v;
      v ^= lb;
      a.push(bitIdxBig(lb));
    }
    return a;
  };
  for (const tg of termGates) {
    const lb = bitsOf(tg.lMask);
    const rb = bitsOf(tg.rMask);
    if (tg.lConst && tg.rConst) c0 ^= 1;
    if (tg.lConst) for (const b of rb) L[b] ^= 1;
    if (tg.rConst) for (const a of lb) L[a] ^= 1;
    for (const a of lb) for (const b of rb) toggleQ(a, b);
  }
  for (let k = 0; k < mInt; k++) {
    const g = intGates[k];
    const zk = n + k;
    const lk = n + mInt + k;
    toggleQ(lk, zk);
    const lb = bitsOf(g.lMask);
    const rb = bitsOf(g.rMask);
    if (g.lConst && g.rConst) L[lk] ^= 1;
    if (g.lConst) for (const b of rb) toggleQ(lk, b);
    if (g.rConst) for (const a of lb) toggleQ(lk, a);
    for (const a of lb) for (const b of rb) T.push([lk, a, b]);
  }
  return { poly: makeCubicPoly(Ntot, c0, L, Q, T), n, mInt };
}

export function dicksonNormalForm(m, AIn, lIn, c0In) {
  const P = Array.from({ length: m }, (_, i) => {
    const v = new Uint8Array(m);
    v[i] = 1;
    return v;
  });
  const B = Array.from({ length: m }, () => new Uint8Array(m));
  for (let i = 0; i < m; i++) {
    for (let j = i + 1; j < m; j++) {
      const b = AIn[i * m + j] & 1;
      B[i][j] = b;
      B[j][i] = b;
    }
  }
  const d = Uint8Array.from(lIn, (x) => x & 1);
  let c = c0In & 1;
  const swapCols = (a, b) => {
    if (a === b) return;
    [P[a], P[b]] = [P[b], P[a]];
    [d[a], d[b]] = [d[b], d[a]];
    for (let k = 0; k < m; k++) [B[a][k], B[b][k]] = [B[b][k], B[a][k]];
    for (let k = 0; k < m; k++) [B[k][a], B[k][b]] = [B[k][b], B[k][a]];
  };
  const addCol = (dst, src) => {
    if (dst === src) return;
    d[dst] ^= d[src] ^ B[src][dst];
    for (let i = 0; i < m; i++) P[dst][i] ^= P[src][i];
    for (let k = 0; k < m; k++) B[dst][k] ^= B[src][k];
    for (let k = 0; k < m; k++) B[k][dst] = B[dst][k];
    B[dst][dst] = 0;
  };
  let pos = 0;
  let r = 0;
  while (pos < m) {
    let pi = -1;
    let pj = -1;
    outer: for (let i = pos; i < m; i++) {
      for (let j = i + 1; j < m; j++) {
        if (B[i][j]) {
          pi = i;
          pj = j;
          break outer;
        }
      }
    }
    if (pi === -1) break;
    swapCols(pos, pi);
    if (pj === pos) pj = pi;
    swapCols(pos + 1, pj);
    for (let k = pos + 2; k < m; k++) {
      const b0 = B[pos][k];
      const b1 = B[pos + 1][k];
      if (b0) addCol(k, pos + 1);
      if (b1) addCol(k, pos);
    }
    pos += 2;
    r++;
  }
  const shift = new Uint8Array(m);
  for (let t = 0; t < r; t++) {
    const a = d[2 * t + 1];
    const b = d[2 * t];
    if (a) for (let i = 0; i < m; i++) shift[i] ^= P[2 * t][i];
    if (b) for (let i = 0; i < m; i++) shift[i] ^= P[2 * t + 1][i];
    c ^= a & b;
    d[2 * t] = 0;
    d[2 * t + 1] = 0;
  }
  let alpha = 0;
  let linIdx = -1;
  for (let k = 2 * r; k < m; k++) {
    if (d[k]) {
      linIdx = k;
      break;
    }
  }
  if (linIdx !== -1) {
    alpha = 1;
    swapCols(2 * r, linIdx);
    for (let k = 2 * r + 1; k < m; k++) if (d[k]) addCol(k, 2 * r);
  }
  return { r, alpha, c, P, shift };
}

export function exactQuadSum(p) {
  if (p.n === 0) return p.c0 ? -1 : 1;
  const { r, alpha, c } = dicksonNormalForm(p.n, p.Q, p.L, p.c0);
  if (alpha === 1) return 0;
  const mag = 2 ** (p.n - r);
  return c ? -mag : mag;
}

export function substituteAffine(poly, cols, shift) {
  const { n, c0, L, Q, T } = poly;
  const k = cols.length;
  let newC0 = c0;
  const newL = new Uint8Array(k);
  const newQ = new Uint8Array(k * k);
  const varsOf = Array.from({ length: n }, () => []);
  for (let a = 0; a < k; a++) {
    const col = cols[a];
    for (let i = 0; i < n; i++) if (col[i]) varsOf[i].push(a);
  }
  for (let i = 0; i < n; i++) {
    if (!L[i]) continue;
    if (shift[i]) newC0 ^= 1;
    for (const a of varsOf[i]) newL[a] ^= 1;
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (!Q[i * n + j]) continue;
      const si = shift[i];
      const sj = shift[j];
      const vi = varsOf[i];
      const vj = varsOf[j];
      if (si && sj) newC0 ^= 1;
      if (si) for (const b of vj) newL[b] ^= 1;
      if (sj) for (const a of vi) newL[a] ^= 1;
      for (const u of vi) {
        for (const v of vj) {
          if (u === v) newL[u] ^= 1;
          else if (u < v) newQ[u * k + v] ^= 1;
          else newQ[v * k + u] ^= 1;
        }
      }
    }
  }
  const tMap = new Map();
  const toggleT = (u, v, w) => {
    if (u === v) {
      if (u === w) newL[u] ^= 1;
      else if (u < w) newQ[u * k + w] ^= 1;
      else newQ[w * k + u] ^= 1;
      return;
    }
    if (u === w) {
      if (u < v) newQ[u * k + v] ^= 1;
      else newQ[v * k + u] ^= 1;
      return;
    }
    if (v === w) {
      if (u < v) newQ[u * k + v] ^= 1;
      else newQ[v * k + u] ^= 1;
      return;
    }
    let a = u;
    let b = v;
    let c = w;
    if (a > b) [a, b] = [b, a];
    if (b > c) [b, c] = [c, b];
    if (a > b) [a, b] = [b, a];
    const key = (a * 1024 + b) * 1024 + c;
    if (tMap.has(key)) tMap.delete(key);
    else tMap.set(key, [a, b, c]);
  };
  for (const [i, j, l] of T) {
    const si = shift[i];
    const sj = shift[j];
    const sl = shift[l];
    const vi = varsOf[i];
    const vj = varsOf[j];
    const vl = varsOf[l];
    if (si && sj && sl) newC0 ^= 1;
    if (si && sj) for (const c of vl) newL[c] ^= 1;
    if (si && sl) for (const b of vj) newL[b] ^= 1;
    if (sj && sl) for (const a of vi) newL[a] ^= 1;
    if (si) {
      for (const u of vj) {
        for (const v of vl) {
          if (u === v) newL[u] ^= 1;
          else if (u < v) newQ[u * k + v] ^= 1;
          else newQ[v * k + u] ^= 1;
        }
      }
    }
    if (sj) {
      for (const u of vi) {
        for (const v of vl) {
          if (u === v) newL[u] ^= 1;
          else if (u < v) newQ[u * k + v] ^= 1;
          else newQ[v * k + u] ^= 1;
        }
      }
    }
    if (sl) {
      for (const u of vi) {
        for (const v of vj) {
          if (u === v) newL[u] ^= 1;
          else if (u < v) newQ[u * k + v] ^= 1;
          else newQ[v * k + u] ^= 1;
        }
      }
    }
    for (const a of vi) for (const b of vj) for (const c of vl) toggleT(a, b, c);
  }
  return {
    n: k,
    c0: newC0,
    L: newL,
    Q: newQ,
    T: Array.from(tMap.values()).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]),
  };
}

export function coordDeriv(poly, v) {
  const { n, L, Q, T } = poly;
  const m = n - 1;
  const mapIdx = new Int32Array(n);
  const compIdx = new Int32Array(m);
  let pos = 0;
  for (let i = 0; i < n; i++) {
    if (i === v) mapIdx[i] = -1;
    else {
      mapIdx[i] = pos;
      compIdx[pos++] = i;
    }
  }
  const c0 = L[v] & 1;
  const l = new Uint8Array(m);
  for (let i = 0; i < n; i++) {
    if (i !== v) l[mapIdx[i]] = i < v ? Q[i * n + v] : Q[v * n + i];
  }
  const A = new Uint8Array(m * m);
  for (const [i, j, k] of T) {
    let u = -1;
    let w = -1;
    if (i === v) {
      u = j;
      w = k;
    } else if (j === v) {
      u = i;
      w = k;
    } else if (k === v) {
      u = i;
      w = j;
    } else continue;
    const mu = mapIdx[u];
    const mw = mapIdx[w];
    if (mu < mw) A[mu * m + mw] ^= 1;
    else A[mw * m + mu] ^= 1;
  }
  return { m, A, l, c0, compIdx };
}

export function solveQuadricPortal(poly, maxCalls = 16384) {
  const memo = new Map();
  let calls = 0;
  let pExits = 0;
  let annihilations = 0;
  let pureMerges = 0;
  let splits = 0;
  let dagHits = 0;
  let budgetExhausted = false;

  const pScore = (r, alpha, c) => {
    if (r === 0 && alpha === 0 && c === 1) return 0;
    if (r === 1 && alpha === 0 && c === 1) return 0.01;
    if (r === 0 && alpha === 1) return 0.02;
    if (r === 0 && alpha === 0 && c === 0) return 0.03;
    if (r === 1 && alpha === 1) return 0.3333;
    if (alpha === 1) return r / (r + 2);
    if (c === 1) return Math.log2((1 << r) - 1) / (r + 2);
    return Math.log2(1 + ((1 << r) - 1) * 0.65) / (r + 1.5);
  };
  const keyOf = (p) => {
    let s = `${p.n}|`;
    for (let i = 0; i < p.n; i++) s += p.L[i];
    s += '|';
    for (let i = 0; i < p.n; i++) {
      for (let j = i + 1; j < p.n; j++) if (p.Q[i * p.n + j]) s += `${i},${j};`;
    }
    s += '|';
    for (const [i, j, k] of p.T) s += `${i},${j},${k};`;
    return s;
  };

  function rec(p) {
    if (budgetExhausted) return 0;
    if (calls >= maxCalls) {
      budgetExhausted = true;
      return 0;
    }
    calls++;
    if (p.T.length === 0) {
      pExits++;
      return exactQuadSum(p);
    }
    const sOut = p.c0 ? -1 : 1;
    const pZ = p.c0 ? { ...p, c0: 0 } : p;
    const key = keyOf(pZ);
    const hit = memo.get(key);
    if (hit !== undefined) {
      dagHits++;
      return sOut * hit;
    }
    let bestScore = 1e9;
    let bestInfo = null;
    let bestD = null;
    for (let v = 0; v < p.n; v++) {
      const info = coordDeriv(pZ, v);
      const D = dicksonNormalForm(info.m, info.A, info.l, info.c0);
      const sc = pScore(D.r, D.alpha, D.c);
      if (sc < bestScore) {
        bestScore = sc;
        bestInfo = info;
        bestD = D;
        if (sc === 0) break;
      }
    }
    const { r, alpha, c, P, shift } = bestD;
    const { m, compIdx } = bestInfo;
    const fullShift = new Uint8Array(p.n);
    for (let j = 0; j < m; j++) fullShift[compIdx[j]] = shift[j];
    const fullCols = P.map((col) => {
      const fc = new Uint8Array(p.n);
      for (let j = 0; j < m; j++) fc[compIdx[j]] = col[j];
      return fc;
    });
    const buildB = (fixedMap, elimIdx, elimConst, elimDeps) => {
      const bShift = Uint8Array.from(fullShift);
      for (const [idx, bit] of fixedMap) {
        if (bit) for (let i = 0; i < p.n; i++) bShift[i] ^= fullCols[idx][i];
      }
      if (elimIdx !== -1 && elimConst) {
        for (let i = 0; i < p.n; i++) bShift[i] ^= fullCols[elimIdx][i];
      }
      const fixedSet = new Set(fixedMap.map(([i]) => i));
      const depSet = new Set(elimDeps);
      const bCols = [];
      for (let a = 0; a < m; a++) {
        if (fixedSet.has(a) || a === elimIdx) continue;
        if (elimIdx !== -1 && depSet.has(a)) {
          const col = Uint8Array.from(fullCols[a]);
          for (let i = 0; i < p.n; i++) col[i] ^= fullCols[elimIdx][i];
          bCols.push(col);
        } else {
          bCols.push(fullCols[a]);
        }
      }
      return substituteAffine(pZ, bCols, bShift);
    };

    let valZ = 0;
    if (r === 0 && alpha === 0) {
      if (c === 1) {
        annihilations++;
        valZ = 0;
      } else {
        pureMerges++;
        valZ = 2 * rec(buildB([], -1, 0, []));
      }
    } else if (alpha === 1) {
      const nb = 1 << r;
      if (nb === 1) pureMerges++;
      else splits++;
      let acc = 0;
      for (let mask = 0; mask < nb; mask++) {
        if (budgetExhausted) break;
        const fixed = [];
        const deps = [];
        for (let t = 0; t < r; t++) {
          const bit = (mask >> t) & 1;
          fixed.push([2 * t, bit]);
          if (bit) deps.push(2 * t + 1);
        }
        acc += rec(buildB(fixed, 2 * r, c, deps));
      }
      valZ = 2 * acc;
    } else {
      const nb = 1 << r;
      const ab = (c === 0 ? 1 : 0) + (nb - 1);
      if (ab === 1) pureMerges++;
      else splits++;
      let acc = 0;
      if (c === 0) {
        const fixed = [];
        for (let t = 0; t < r; t++) fixed.push([2 * t, 0]);
        acc += rec(buildB(fixed, -1, 0, []));
      }
      for (let mask = 1; mask < nb; mask++) {
        if (budgetExhausted) break;
        const fixed = [];
        const deps = [];
        for (let t = 0; t < r; t++) {
          const bit = (mask >> t) & 1;
          fixed.push([2 * t, bit]);
        }
        let pT = 0;
        for (let t = 0; t < r; t++) {
          if ((mask >> t) & 1) {
            pT = t;
            break;
          }
        }
        for (let t = pT + 1; t < r; t++) {
          if ((mask >> t) & 1) deps.push(2 * t + 1);
        }
        acc += rec(buildB(fixed, 2 * pT + 1, c, deps));
      }
      valZ = 2 * acc;
    }
    if (!budgetExhausted) memo.set(key, valZ);
    return sOut * valZ;
  }

  const sum = rec(poly);
  return {
    sum: budgetExhausted ? null : sum,
    calls,
    pExits,
    annihilations,
    pureMerges,
    splits,
    dagHits,
    budgetExhausted,
  };
}

export function runQuadricPortalSharpSat(circ, maxCalls = 16384) {
  const { poly, n, mInt } = circuitToDualCubic(circ);
  const res = solveQuadricPortal(poly, maxCalls);
  if (res.budgetExhausted || res.sum === null) {
    return { sharpSat: null, ...res };
  }
  const exactWalsh0 = res.sum / 2 ** mInt;
  const sharpSat = ((1 << n) - exactWalsh0) / 2;
  return { sharpSat, ...res };
}
