/**
 * src/circuits.mjs — B_2 = {AND, XOR, 1} Boolean DAG representation, exact evaluator,
 * gate compaction, and canonical circuit builders.
 */

import { bitIdxBig, makeRng, parityBig } from './bits.mjs';

export function evalCircuit(circ, xBits) {
  let st = BigInt(xBits);
  const { n, gates, outMask, outConst } = circ;
  for (let k = 0; k < gates.length; k++) {
    const g = gates[k];
    const lv = parityBig(g.lMask & st) ^ g.lConst;
    const rv = parityBig(g.rMask & st) ^ g.rConst;
    if (lv & rv) st |= 1n << BigInt(n + k);
  }
  return parityBig(outMask & st) ^ outConst;
}

export function bruteSharpSat(circ) {
  const lim = 1 << circ.n;
  let cnt = 0;
  for (let x = 0; x < lim; x++) {
    if (evalCircuit(circ, x)) cnt++;
  }
  return cnt;
}

export function classifyGates(circ) {
  const { n, gates, outMask } = circ;
  const m = gates.length;
  const usedLater = new Array(m).fill(false);
  for (let k = 0; k < m; k++) {
    const bit = 1n << BigInt(n + k);
    for (let j = k + 1; j < m; j++) {
      if ((gates[j].lMask & bit) !== 0n || (gates[j].rMask & bit) !== 0n) {
        usedLater[k] = true;
        break;
      }
    }
  }
  const internalIdx = [];
  const terminalIdx = [];
  for (let k = 0; k < m; k++) {
    if (usedLater[k]) internalIdx.push(k);
    else terminalIdx.push(k);
  }
  const activeTerminalIdx = terminalIdx.filter((k) => (outMask & (1n << BigInt(n + k))) !== 0n);
  return { internalIdx, terminalIdx, activeTerminalIdx };
}

export function compactCircuit(circ) {
  const { n, gates, outMask, outConst } = circ;
  const { internalIdx, activeTerminalIdx } = classifyGates(circ);
  const mInt = internalIdx.length;
  const map = new Map();
  for (let i = 0; i < n; i++) map.set(i, i);
  for (let i = 0; i < mInt; i++) map.set(n + internalIdx[i], n + i);

  const remap = (mask) => {
    let out = 0n;
    let m = mask;
    while (m > 0n) {
      const lsb = m & -m;
      m ^= lsb;
      const mp = map.get(bitIdxBig(lsb));
      if (mp !== undefined) out |= 1n << BigInt(mp);
    }
    return out;
  };

  const intGates = internalIdx.map((k) => ({
    lMask: remap(gates[k].lMask),
    lConst: gates[k].lConst & 1,
    rMask: remap(gates[k].rMask),
    rConst: gates[k].rConst & 1,
  }));
  const termGates = activeTerminalIdx.map((k) => ({
    lMask: remap(gates[k].lMask),
    lConst: gates[k].lConst & 1,
    rMask: remap(gates[k].rMask),
    rConst: gates[k].rConst & 1,
  }));

  return {
    n,
    mInt,
    tAct: termGates.length,
    N: n + mInt,
    intGates,
    termGates,
    outLin: remap(outMask),
    outConst: outConst & 1,
  };
}

export function buildDenseXorExpander(n, mInt, seed) {
  const rng = makeRng(seed);
  const randMask = (maxBits) => {
    let m = 0n;
    for (let i = 0; i < maxBits; i++) {
      if (rng() & 1) m |= 1n << BigInt(i);
    }
    if (m === 0n) m = 1n << BigInt(rng() % maxBits);
    return m;
  };
  const mAnd = mInt + 1;
  const gates = [];
  for (let k = 0; k < mInt; k++) {
    const maxBits = n + k;
    let lMask = randMask(maxBits);
    let rMask = randMask(maxBits);
    if (k > 0) {
      const prevBit = 1n << BigInt(n + (k - 1));
      if (((lMask | rMask) & prevBit) === 0n) {
        if (rng() & 1) lMask |= prevBit;
        else rMask |= prevBit;
      }
    }
    if (lMask === rMask) rMask ^= 1n << BigInt(rng() % maxBits);
    if (rMask === 0n) rMask = 1n;
    gates.push({ lMask, lConst: rng() & 1, rMask, rConst: rng() & 1 });
  }
  let tl = randMask(n + mInt);
  let tr = randMask(n + mInt);
  if (mInt > 0) {
    const lastBit = 1n << BigInt(n + mInt - 1);
    if (((tl | tr) & lastBit) === 0n) tl |= lastBit;
  }
  if (tl === tr) tr ^= 1n;
  gates.push({ lMask: tl, lConst: rng() & 1, rMask: tr, rConst: rng() & 1 });
  return {
    name: `exp_${n}_${mInt}_${seed}`,
    n,
    gates,
    outMask: 1n << BigInt(n + mAnd - 1),
    outConst: 0,
  };
}

export function buildMaj3Compose(d) {
  const n = 3 ** d;
  const gates = [];
  let wires = Array.from({ length: n }, (_, i) => 1n << BigInt(i));
  for (let lvl = 1; lvl <= d; lvl++) {
    const next = [];
    for (let i = 0; i < wires.length; i += 3) {
      const a = wires[i];
      const b = wires[i + 1];
      const c = wires[i + 2];
      const id = n + gates.length;
      gates.push({ lMask: a ^ b, lConst: 0, rMask: a ^ c, rConst: 0 });
      next.push(a ^ (1n << BigInt(id)));
    }
    wires = next;
  }
  return { name: `MAJ3_o${d}`, n, gates, outMask: wires[0], outConst: 0 };
}

export function buildDet3F2() {
  const n = 9;
  const gates = [];
  const x = (r, c) => 1n << BigInt(r * 3 + c);
  const and = (l, r) => {
    const id = n + gates.length;
    gates.push({ lMask: l, lConst: 0, rMask: r, rConst: 0 });
    return 1n << BigInt(id);
  };
  const m0 = and(x(1, 1), x(2, 2)) ^ and(x(1, 2), x(2, 1));
  const m1 = and(x(1, 0), x(2, 2)) ^ and(x(1, 2), x(2, 0));
  const m2 = and(x(1, 0), x(2, 1)) ^ and(x(1, 1), x(2, 0));
  return {
    name: 'DET_3(F2)',
    n,
    gates,
    outMask: and(x(0, 0), m0) ^ and(x(0, 1), m1) ^ and(x(0, 2), m2),
    outConst: 0,
  };
}

export function buildClique3K5() {
  const eIdx = Array.from({ length: 5 }, () => Array(5).fill(-1));
  let ec = 0;
  for (let i = 0; i < 5; i++) {
    for (let j = i + 1; j < 5; j++) {
      eIdx[i][j] = ec;
      eIdx[j][i] = ec;
      ec++;
    }
  }
  const n = 10;
  const gates = [];
  const and = (l, lc, r, rc) => {
    const id = n + gates.length;
    gates.push({ lMask: l, lConst: lc, rMask: r, rConst: rc });
    return 1n << BigInt(id);
  };
  const tris = [];
  for (let a = 0; a < 5; a++) {
    for (let b = a + 1; b < 5; b++) {
      for (let c = b + 1; c < 5; c++) {
        const t1 = and(1n << BigInt(eIdx[a][b]), 0, 1n << BigInt(eIdx[a][c]), 0);
        tris.push(and(t1, 0, 1n << BigInt(eIdx[b][c]), 0));
      }
    }
  }
  let cur = tris.map((b) => [b, 1]);
  while (cur.length > 1) {
    const next = [];
    for (let i = 0; i < cur.length; i += 2) {
      if (i + 1 < cur.length) {
        next.push([and(cur[i][0], cur[i][1], cur[i + 1][0], cur[i + 1][1]), 0]);
      } else {
        next.push(cur[i]);
      }
    }
    cur = next;
  }
  return { name: 'CLIQUE_3(K_5)', n, gates, outMask: cur[0][0], outConst: 1 };
}

export function buildRandom2SatCircuit(n, numClauses, seed) {
  const rng = makeRng(seed);
  const gates = [];
  const and = (l, lc, r, rc) => {
    const id = n + gates.length;
    gates.push({ lMask: l, lConst: lc, rMask: r, rConst: rc });
    return 1n << BigInt(id);
  };
  let cur = [];
  for (let c = 0; c < numClauses; c++) {
    const a = rng() % n;
    let b = rng() % n;
    if (b === a) b = (b + 1) % n;
    const sa = rng() & 1;
    const sb = rng() & 1;
    const bad = and(1n << BigInt(a), sa ^ 1, 1n << BigInt(b), sb ^ 1);
    cur.push([bad, 1]);
  }
  while (cur.length > 1) {
    const next = [];
    for (let i = 0; i < cur.length; i += 2) {
      if (i + 1 < cur.length) {
        next.push([and(cur[i][0], cur[i][1], cur[i + 1][0], cur[i + 1][1]), 0]);
      } else {
        next.push(cur[i]);
      }
    }
    cur = next;
  }
  return {
    name: `2sat_${n}_${numClauses}_${seed}`,
    n,
    gates,
    outMask: cur[0][0],
    outConst: cur[0][1],
  };
}

export function buildParityTrap(n, seed) {
  const rng = makeRng(seed);
  const gates = [];
  for (let k = 0; k < n; k++) {
    let lm = 0n;
    let rm = 0n;
    for (let i = 0; i < n; i++) {
      if (rng() & 1) lm |= 1n << BigInt(i);
      if (rng() & 1) rm |= 1n << BigInt(i);
    }
    if (lm === 0n) lm = 1n << BigInt(k);
    if (rm === 0n) rm = 1n << BigInt((k + 1) % n);
    gates.push({ lMask: lm, lConst: rng() & 1, rMask: rm, rConst: rng() & 1 });
  }
  const allZ = ((1n << BigInt(n)) - 1n) << BigInt(n);
  gates.push({ lMask: allZ, lConst: 0, rMask: allZ ^ (1n << BigInt(n)), rConst: 1 });
  return { name: `trap_${n}_${seed}`, n, gates, outMask: 1n << BigInt(n + n), outConst: 0 };
}

export function buildCrossLayer(n, seed) {
  const rng = makeRng(seed);
  const gates = [];
  const half = n >> 1;
  for (let i = 0; i < half; i++) {
    gates.push({ lMask: 1n << BigInt(2 * i), lConst: 0, rMask: 1n << BigInt(2 * i + 1), rConst: 0 });
  }
  for (let k = half; k < n; k++) {
    let lm = 0n;
    let rm = 0n;
    for (let j = 0; j < half; j++) {
      if (rng() & 1) lm |= 1n << BigInt(n + j);
      if (rng() & 1) rm |= 1n << BigInt(n + j);
    }
    if (lm === 0n) lm = 1n << BigInt(n + (k % half));
    if (rm === 0n) rm = 1n << BigInt(n + ((k + 1) % half));
    gates.push({ lMask: lm, lConst: rng() & 1, rMask: rm, rConst: rng() & 1 });
  }
  const term = ((1n << BigInt(n)) - 1n) << BigInt(n);
  gates.push({ lMask: term, lConst: 0, rMask: term & ~(1n << BigInt(n)), rConst: 1 });
  return { name: `cross_${n}_${seed}`, n, gates, outMask: 1n << BigInt(n + n), outConst: 0 };
}
