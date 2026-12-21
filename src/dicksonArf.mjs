/**
 * src/dicksonArf.mjs — Exact Dickson–Arf quadratic Gauss sum reduction over F_2,
 * symplectic substitution, upper-triangular quadratic evaluation, F_2 nullspace basis,
 * and the exact Dual-Lagrange Linear-Averaged Symplectic Support Identity.
 */

import { bitIdxBig, maxBitIdxBig, parityBig, pop32, popBig } from './bits.mjs';
import { compactCircuit } from './circuits.mjs';

export function addAndProduct(adj, state, lMask, lConst, rMask, rConst) {
  state.c ^= lConst & rConst;
  if (lConst) state.lin ^= rMask;
  if (rConst) state.lin ^= lMask;
  state.lin ^= lMask & rMask;
  let lm = lMask;
  while (lm > 0n) {
    const lowA = lm & -lm;
    lm ^= lowA;
    const a = bitIdxBig(lowA);
    const toggle = rMask & ~lowA;
    adj[a] ^= toggle;
    let tm = toggle;
    while (tm > 0n) {
      const lowB = tm & -tm;
      tm ^= lowB;
      adj[bitIdxBig(lowB)] ^= lowA;
    }
  }
}

export function dicksonGaussSum(N, adjIn, linIn, cIn, activeInit) {
  const adj = adjIn.slice();
  let lin = linIn;
  let c = cIn & 1;
  let sympRank = 0;
  let active = activeInit;
  const nVars = popBig(active);
  for (let i = 0; i < N; i++) {
    const bi = 1n << BigInt(i);
    if ((active & bi) === 0n) continue;
    const rowI = adj[i] & active;
    if (rowI === 0n) continue;
    const bj = rowI & -rowI;
    const j = bitIdxBig(bj);
    const uMask = rowI ^ bj;
    const uConst = Number((lin >> BigInt(i)) & 1n);
    const vMask = (adj[j] & active) ^ bi;
    const vConst = Number((lin >> BigInt(j)) & 1n);
    active ^= bi | bj;
    sympRank += 2;
    c ^= uConst & vConst;
    if (uConst) lin ^= vMask;
    if (vConst) lin ^= uMask;
    lin ^= uMask & vMask;
    let um = uMask;
    while (um > 0n) {
      const lowA = um & -um;
      um ^= lowA;
      const a = bitIdxBig(lowA);
      const toggle = vMask & ~lowA;
      adj[a] ^= toggle;
      let tm = toggle;
      while (tm > 0n) {
        const lowB = tm & -tm;
        tm ^= lowB;
        adj[bitIdxBig(lowB)] ^= lowA;
      }
    }
  }
  const radDim = nVars - sympRank;
  if ((lin & active) !== 0n) {
    return { nonZero: false, sign: 0, log2Abs: -1, sympRank, radDim, nVars };
  }
  return { nonZero: true, sign: c ? -1 : 1, log2Abs: radDim + (sympRank >> 1), sympRank, radDim, nVars };
}

export function substituteVarInPoly(N, adj, state, p, rhsMask, rhsConst) {
  const bp = 1n << BigInt(p);
  const lp = Number((state.lin >> BigInt(p)) & 1n);
  if (lp) {
    state.c ^= rhsConst;
    state.lin ^= rhsMask;
    state.lin ^= bp;
  }
  const nbr = adj[p];
  if (nbr !== 0n) {
    adj[p] = 0n;
    let tm = nbr;
    while (tm > 0n) {
      const lb = tm & -tm;
      tm ^= lb;
      adj[bitIdxBig(lb)] ^= bp;
    }
    addAndProduct(adj, state, nbr, 0, rhsMask, rhsConst);
  }
}

export function substMask(mask, cBit, p, rhsMask, rhsConst) {
  const bp = 1n << BigInt(p);
  if ((mask & bp) === 0n) return [mask, cBit];
  return [(mask ^ bp) ^ rhsMask, cBit ^ rhsConst];
}

export function upperTriQuad(adj, w) {
  let q = 0;
  let wm = w;
  while (wm > 0n) {
    const la = wm & -wm;
    wm ^= la;
    const a = bitIdxBig(la);
    q ^= parityBig(adj[a] & wm);
  }
  return q;
}

export function nullspaceBasis(rows, activeMask) {
  const activeBits = [];
  let am = activeMask;
  while (am > 0n) {
    const lb = am & -am;
    am ^= lb;
    activeBits.push(bitIdxBig(lb));
  }
  if (activeBits.length === 0) return [];

  const pivotMap = new Map();
  for (let r of rows) {
    r &= activeMask;
    while (r > 0n) {
      const p = maxBitIdxBig(r);
      const existing = pivotMap.get(p);
      if (existing !== undefined) r ^= existing;
      else {
        pivotMap.set(p, r);
        break;
      }
    }
  }

  const pivotCols = Array.from(pivotMap.keys()).sort((a, b) => a - b);
  for (let i = 0; i < pivotCols.length; i++) {
    const pi = pivotCols[i];
    const bpi = 1n << BigInt(pi);
    const rowI = pivotMap.get(pi);
    for (let j = i + 1; j < pivotCols.length; j++) {
      const pj = pivotCols[j];
      const rowJ = pivotMap.get(pj);
      if ((rowJ & bpi) !== 0n) pivotMap.set(pj, rowJ ^ rowI);
    }
  }

  const basis = [];
  for (const col of activeBits) {
    if (pivotMap.has(col)) continue;
    let v = 1n << BigInt(col);
    const bCol = 1n << BigInt(col);
    for (const pi of pivotCols) {
      const rowI = pivotMap.get(pi);
      if ((rowI & bCol) !== 0n) v |= 1n << BigInt(pi);
    }
    basis.push(v);
  }
  return basis;
}

/**
 * Exact Dual-Lagrange Linear-Averaged Symplectic Support Identity:
 *   sum_{ell in F_2^N} |B_symp(C_ell)| === sum_{lam in F_2^{mInt}} 2^{sympRank(B(lam))}
 */
export function verifyLinearAveragedSupportIdentity(circ) {
  const cc = compactCircuit(circ);
  const { n, mInt, N } = cc;
  const totalLam = 1 << mInt;
  const totalEll = 1 << N;
  const fullActive = (1n << BigInt(N)) - 1n;

  const baseForms = [];
  let theoreticalSum = 0n;
  for (let lam = 0; lam < totalLam; lam++) {
    const adj = new Array(N).fill(0n);
    const state = { lin: cc.outLin, c: cc.outConst };
    for (const tg of cc.termGates) {
      addAndProduct(adj, state, tg.lMask, tg.lConst, tg.rMask, tg.rConst);
    }
    for (let i = 0; i < mInt; i++) {
      if ((lam & (1 << i)) !== 0) {
        const g = cc.intGates[i];
        state.lin ^= 1n << BigInt(n + i);
        addAndProduct(adj, state, g.lMask, g.lConst, g.rMask, g.rConst);
      }
    }
    const baseRes = dicksonGaussSum(N, adj, state.lin, state.c, fullActive);
    theoreticalSum += 1n << BigInt(baseRes.sympRank);
    baseForms.push({ adj, state });
  }

  let empiricalSum = 0n;
  for (let ell = 0; ell < totalEll; ell++) {
    const ellBig = BigInt(ell);
    for (let lam = 0; lam < totalLam; lam++) {
      const bf = baseForms[lam];
      const res = dicksonGaussSum(N, bf.adj, bf.state.lin ^ ellBig, bf.state.c, fullActive);
      if (res.nonZero) empiricalSum += 1n;
    }
  }

  return {
    n,
    mInt,
    N,
    empiricalSum,
    theoreticalSum,
    exactMatch: empiricalSum === theoreticalSum,
    meanOverEll: Number(empiricalSum) / totalEll,
  };
}

/**
 * Exact Dual-Lagrange symplectic decomposition for a single circuit C:
 * separates causal cones, active-wire rank deficit, conditional survival expectation
 * sum_{cones} 2^{-(nEff - sympRank)}, and naive uncapped (5/2)^{m_int} / 2^{n - 2t}.
 */
export function analyzeSymplecticDecomposition(circ) {
  const cc = compactCircuit(circ);
  const { n, mInt, tAct, N, intGates, termGates, outLin, outConst } = cc;
  const totalFibers = 1 << mInt;

  const usedByTermOrOut = new Array(mInt).fill(false);
  const childrenMask = new Array(mInt).fill(0);
  for (let i = 0; i < mInt; i++) {
    const bit = 1n << BigInt(n + i);
    if ((outLin & bit) !== 0n) usedByTermOrOut[i] = true;
    for (const tg of termGates) {
      if ((tg.lMask & bit) !== 0n || (tg.rMask & bit) !== 0n) usedByTermOrOut[i] = true;
    }
    let cm = 0;
    for (let j = i + 1; j < mInt; j++) {
      if ((intGates[j].lMask & bit) !== 0n || (intGates[j].rMask & bit) !== 0n) cm |= 1 << j;
    }
    childrenMask[i] = cm;
  }

  let totalSigned = 0n;
  let causalCones = 0;
  let sympNonZero = 0;
  let sumExpectedCond = 0;
  let sumExpectedCap = 0;
  let sumRankDeficit = 0;
  let rankViol = 0;
  let falsePrune = 0;

  for (let lam = 0; lam < totalFibers; lam++) {
    const w = pop32(lam);
    sumExpectedCap += 2 ** -Math.max(0, N - 2 * (w + tAct));

    let isCone = true;
    for (let i = 0; i < mInt; i++) {
      if ((lam & (1 << i)) !== 0 && !usedByTermOrOut[i] && (childrenMask[i] & lam) === 0) {
        isCone = false;
        break;
      }
    }
    if (isCone) causalCones++;

    const adj = new Array(N).fill(0n);
    const state = { lin: outLin, c: outConst };
    let activeVar = (1n << BigInt(n)) - 1n;
    activeVar |= outLin;
    for (const tg of termGates) {
      addAndProduct(adj, state, tg.lMask, tg.lConst, tg.rMask, tg.rConst);
      activeVar |= tg.lMask | tg.rMask;
    }
    for (let i = 0; i < mInt; i++) {
      if ((lam & (1 << i)) !== 0) {
        const g = intGates[i];
        state.lin ^= 1n << BigInt(n + i);
        addAndProduct(adj, state, g.lMask, g.lConst, g.rMask, g.rConst);
        activeVar |= (1n << BigInt(n + i)) | g.lMask | g.rMask;
      }
    }

    const res = dicksonGaussSum(N, adj, state.lin, state.c, activeVar);
    const inactiveCount = N - res.nVars;
    if (res.sympRank > 2 * (w + tAct)) rankViol++;
    if (!isCone && res.nonZero) falsePrune++;

    if (isCone) {
      const nEff = res.nVars;
      const radEff = nEff - res.sympRank;
      sumRankDeficit += 2 * (w + tAct) - res.sympRank;
      sumExpectedCond += 2 ** -radEff;
    }
    if (res.nonZero) {
      sympNonZero++;
      totalSigned += BigInt(res.sign) * (1n << BigInt(res.log2Abs + inactiveCount));
    }
  }

  const exactWalsh0 = totalSigned / (1n << BigInt(mInt));
  const dualSharpSat = Number(((1n << BigInt(n)) - exactWalsh0) / 2n);

  return {
    n,
    mInt,
    tAct,
    N,
    totalFibers,
    causalCones,
    sympNonZero,
    dualSharpSat,
    rankViol,
    falsePrune,
    sumExpectedCond,
    sumExpectedCap,
    meanRankDeficitOnCone: causalCones ? sumRankDeficit / causalCones : 0,
    naiveClosedForm: 2.5 ** mInt / 2 ** (n - 2 * tAct),
  };
}
