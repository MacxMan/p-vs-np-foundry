/**
 * src/tsre.mjs — Exact Triangular Symplectic-Radical Elimination (TSRE)
 * with optional:
 *   - enableCollapse: in-flight affine gate elimination
 *   - enableOR:       orthogonal-radical fixed-point RREF propagation (exact upperTriQuad)
 *   - enablePD:       adaptive primal-dual bottom-gate linear hyperplane cut
 *                     (triggers when mRem > floor(pdRatioThresh * nRem))
 *   - enableSyz:      single-gate complement radical syzygy propagation when W_U^perp = {0}
 */

import { bitIdxBig, maxBitIdxBig, parityBig, popBig } from './bits.mjs';
import { compactCircuit } from './circuits.mjs';
import {
  addAndProduct,
  dicksonGaussSum,
  nullspaceBasis,
  substMask,
  substituteVarInPoly,
  upperTriQuad,
} from './dicksonArf.mjs';

function affineOfGate(g) {
  if (g.lMask === 0n) {
    return g.lConst === 0 ? { mask: 0n, c: 0 } : { mask: g.rMask, c: g.rConst };
  }
  if (g.rMask === 0n) {
    return g.rConst === 0 ? { mask: 0n, c: 0 } : { mask: g.lMask, c: g.lConst };
  }
  if (g.lMask === g.rMask) {
    return g.lConst === g.rConst ? { mask: g.lMask, c: g.lConst } : { mask: 0n, c: 0 };
  }
  return null;
}

function applyPrimalCut(N, active, adj, state, gates, subst, lamForced, Lmask, rhsVal, mInt, n) {
  const p = maxBitIdxBig(Lmask);
  const bp = 1n << BigInt(p);
  const rhsMask = Lmask ^ bp;
  const rhsConst = rhsVal & 1;

  const nextActive = active ^ bp;
  const nextAdj = adj.slice();
  const nextState = { lin: state.lin, c: state.c };
  substituteVarInPoly(N, nextAdj, nextState, p, rhsMask, rhsConst);

  const nextGates = gates.slice();
  for (let j = 0; j < mInt; j++) {
    const gj = nextGates[j];
    if (gj === null) continue;
    const [lm, lc] = substMask(gj.lMask, gj.lConst, p, rhsMask, rhsConst);
    const [rm, rc] = substMask(gj.rMask, gj.rConst, p, rhsMask, rhsConst);
    nextGates[j] = { lMask: lm, lConst: lc, rMask: rm, rConst: rc };
  }
  const nextSubst = subst.slice();
  for (let j = 0; j < mInt; j++) {
    const sj = nextSubst[n + j];
    if (sj !== null) {
      const [sm, sc] = substMask(sj.mask, sj.c, p, rhsMask, rhsConst);
      nextSubst[n + j] = { mask: sm, c: sc };
    }
  }
  return {
    active: nextActive,
    adj: nextAdj,
    state: nextState,
    gates: nextGates,
    subst: nextSubst,
    lamForced: lamForced.slice(),
  };
}

export function runTsre(circ, opts = {}) {
  const enableCollapse = Boolean(opts.enableCollapse);
  const enableOR = Boolean(opts.enableOR);
  const enablePD = Boolean(opts.enablePD);
  const enableSyz = Boolean(opts.enableSyz);
  const pdRatioThresh = opts.pdRatioThresh ?? 1.22;

  const cc = compactCircuit(circ);
  const { n, mInt, N, intGates, termGates, outLin, outConst } = cc;

  const adj0 = new Array(N).fill(0n);
  const state0 = { lin: outLin, c: outConst };
  for (const tg of termGates) {
    addAndProduct(adj0, state0, tg.lMask, tg.lConst, tg.rMask, tg.rConst);
  }

  const gates0 = intGates.map((g) => ({
    lMask: g.lMask,
    lConst: g.lConst,
    rMask: g.rMask,
    rConst: g.rConst,
  }));
  const subst0 = new Array(N).fill(null);
  const lamForced0 = new Int8Array(mInt).fill(-1);
  const active0 = (1n << BigInt(N)) - 1n;
  const xAllMask = (1n << BigInt(n)) - 1n;

  let nodes = 0;
  let leaves = 0;
  let forcedSteps = 0;
  let collapsedGates = 0;
  let earlyPrunes = 0;
  let orPrunes = 0;
  let orForcedLams = 0;
  let syzForcedLams = 0;
  let primalCuts = 0;

  function rec(k, active, adj, state, gates, subst, lamForced) {
    nodes++;
    let curActive = active;
    let curAdj = adj;
    let curState = state;
    let curGates = gates;
    let curSubst = subst;
    let curLam = lamForced;
    let scale = 1n;
    let cloned = false;

    const ensureClone = () => {
      if (!cloned) {
        curAdj = curAdj.slice();
        curState = { lin: curState.lin, c: curState.c };
        curGates = curGates.slice();
        curSubst = curSubst.slice();
        curLam = curLam.slice();
        cloned = true;
      }
    };

    let outerProgress = true;
    while (outerProgress && k >= 0) {
      outerProgress = false;

      if (enableCollapse) {
        for (let j = k; j >= 0; j--) {
          const vj = n + j;
          const bzj = 1n << BigInt(vj);
          if (curSubst[vj] !== null || (curActive & bzj) === 0n || curGates[j] === null) continue;
          if (curLam[j] !== -1) continue;
          const aff = affineOfGate(curGates[j]);
          if (aff !== null) {
            ensureClone();
            collapsedGates++;
            curActive ^= bzj;
            substituteVarInPoly(N, curAdj, curState, vj, aff.mask, aff.c);
            for (let h = j + 1; h <= k; h++) {
              const gh = curGates[h];
              if (gh !== null) {
                const [lm, lc] = substMask(gh.lMask, gh.lConst, vj, aff.mask, aff.c);
                const [rm, rc] = substMask(gh.rMask, gh.rConst, vj, aff.mask, aff.c);
                curGates[h] = { lMask: lm, lConst: lc, rMask: rm, rConst: rc };
              }
              if (curSubst[n + h] !== null) {
                const [sm, sc] = substMask(
                  curSubst[n + h].mask,
                  curSubst[n + h].c,
                  vj,
                  aff.mask,
                  aff.c
                );
                curSubst[n + h] = { mask: sm, c: sc };
              }
            }
            curSubst[vj] = { mask: aff.mask, c: aff.c };
            curGates[j] = null;
            scale *= 2n;
            if (enablePD) outerProgress = true;
          }
        }
      }

      if (!enableOR) break;

      const U = [];
      for (let j = 0; j <= k; j++) {
        if (curGates[j] !== null && curLam[j] === -1) U.push(j);
      }
      if (U.length === 0) break;

      const adjRows = [];
      let am = curActive;
      while (am > 0n) {
        const lb = am & -am;
        am ^= lb;
        const v = bitIdxBig(lb);
        const row = curAdj[v] & curActive;
        if (row !== 0n) adjRows.push(row);
      }
      const wRows = adjRows.slice();
      for (let t = 0; t < U.length; t++) {
        const gj = curGates[U[t]];
        const lm = gj.lMask & curActive;
        const rm = gj.rMask & curActive;
        if (lm !== 0n) wRows.push(lm);
        if (rm !== 0n) wRows.push(rm);
      }

      const basis = nullspaceBasis(wRows, curActive);
      if (basis.length > 0) {
        const mMasks = U.map((j) => {
          const sj = curSubst[n + j];
          return sj !== null ? sj.mask & curActive : (1n << BigInt(n + j)) & curActive;
        });

        const uLen = U.length;
        const rhsBit = 1n << BigInt(uLen);
        const pivotEq = new Map();

        for (let b = 0; b < basis.length; b++) {
          const w = basis[b];
          const qVal = parityBig(curState.lin & w) ^ upperTriQuad(curAdj, w);
          let eq = qVal ? rhsBit : 0n;
          for (let t = 0; t < uLen; t++) {
            if (parityBig(mMasks[t] & w)) eq |= 1n << BigInt(t);
          }
          let lhs = eq & (rhsBit - 1n);
          while (lhs > 0n) {
            const p = maxBitIdxBig(lhs);
            const ex = pivotEq.get(p);
            if (ex !== undefined) {
              eq ^= ex;
              lhs = eq & (rhsBit - 1n);
            } else {
              pivotEq.set(p, eq);
              break;
            }
          }
          if ((eq & (rhsBit - 1n)) === 0n && (eq & rhsBit) !== 0n) {
            orPrunes++;
            return 0n;
          }
        }

        if (pivotEq.size > 0) {
          const pCols = Array.from(pivotEq.keys()).sort((a, b) => a - b);
          for (let i = 0; i < pCols.length; i++) {
            const pi = pCols[i];
            const bpi = 1n << BigInt(pi);
            const rowI = pivotEq.get(pi);
            for (let j = i + 1; j < pCols.length; j++) {
              const pj = pCols[j];
              const rowJ = pivotEq.get(pj);
              if ((rowJ & bpi) !== 0n) pivotEq.set(pj, rowJ ^ rowI);
            }
          }

          for (const pi of pCols) {
            const eq = pivotEq.get(pi);
            const lhs = eq & (rhsBit - 1n);
            if (lhs === 1n << BigInt(pi)) {
              const val = (eq & rhsBit) !== 0n ? 1 : 0;
              const j = U[pi];
              ensureClone();
              curLam[j] = val;
              orForcedLams++;
              outerProgress = true;
              if (val === 1) {
                const gj = curGates[j];
                const sj = curSubst[n + j];
                if (sj !== null) {
                  curState.lin ^= sj.mask;
                  curState.c ^= sj.c;
                } else {
                  curState.lin ^= 1n << BigInt(n + j);
                }
                addAndProduct(curAdj, curState, gj.lMask, gj.lConst, gj.rMask, gj.rConst);
              }
            }
          }
        }
      } else if (enableSyz && U.length <= 20) {
        for (let idx = 0; idx < U.length; idx++) {
          const jSkip = U[idx];
          const subRows = adjRows.slice();
          for (let t = 0; t < U.length; t++) {
            if (t === idx) continue;
            const gt = curGates[U[t]];
            const lm = gt.lMask & curActive;
            const rm = gt.rMask & curActive;
            if (lm !== 0n) subRows.push(lm);
            if (rm !== 0n) subRows.push(rm);
          }
          const subBasis = nullspaceBasis(subRows, curActive);
          if (subBasis.length === 0) continue;

          const remU = [];
          for (let t = 0; t < U.length; t++) if (t !== idx) remU.push(U[t]);
          const remMasks = remU.map((j) => {
            const sj = curSubst[n + j];
            return sj !== null ? sj.mask & curActive : (1n << BigInt(n + j)) & curActive;
          });
          const uLen = remU.length;
          const rhsBit = 1n << BigInt(uLen);
          const pivotEq = new Map();
          let forcedOne = false;
          for (let b = 0; b < subBasis.length; b++) {
            const w = subBasis[b];
            const qVal = parityBig(curState.lin & w) ^ upperTriQuad(curAdj, w);
            let eq = qVal ? rhsBit : 0n;
            for (let t = 0; t < uLen; t++) {
              if (parityBig(remMasks[t] & w)) eq |= 1n << BigInt(t);
            }
            let lhs = eq & (rhsBit - 1n);
            while (lhs > 0n) {
              const p = maxBitIdxBig(lhs);
              const ex = pivotEq.get(p);
              if (ex !== undefined) {
                eq ^= ex;
                lhs = eq & (rhsBit - 1n);
              } else {
                pivotEq.set(p, eq);
                break;
              }
            }
            if ((eq & (rhsBit - 1n)) === 0n && (eq & rhsBit) !== 0n) {
              forcedOne = true;
              break;
            }
          }
          if (forcedOne) {
            ensureClone();
            curLam[jSkip] = 1;
            syzForcedLams++;
            orForcedLams++;
            const gj = curGates[jSkip];
            const sj = curSubst[n + jSkip];
            if (sj !== null) {
              curState.lin ^= sj.mask;
              curState.c ^= sj.c;
            } else {
              curState.lin ^= 1n << BigInt(n + jSkip);
            }
            addAndProduct(curAdj, curState, gj.lMask, gj.lConst, gj.rMask, gj.rConst);
            outerProgress = true;
            break;
          }
        }
      }
    }

    let gUsed = 0n;
    let mRem = 0;
    for (let j = 0; j <= k; j++) {
      const gj = curGates[j];
      if (gj !== null && curLam[j] === -1) {
        mRem++;
        gUsed |= gj.lMask | gj.rMask;
        const sj = curSubst[n + j];
        if (sj !== null) gUsed |= sj.mask;
      }
    }
    const activeX = curActive & xAllMask;
    let deadX = activeX & ~gUsed;
    while (deadX > 0n) {
      const lb = deadX & -deadX;
      deadX ^= lb;
      const i = bitIdxBig(lb);
      if ((curAdj[i] & curActive) === 0n && ((curState.lin >> BigInt(i)) & 1n) === 1n) {
        earlyPrunes++;
        return 0n;
      }
    }

    while (k >= 0 && curGates[k] === null) k--;

    if (k < 0) {
      leaves++;
      const res = dicksonGaussSum(N, curAdj, curState.lin, curState.c, curActive);
      if (!res.nonZero) return 0n;
      return scale * BigInt(res.sign) * (1n << BigInt(res.log2Abs));
    }

    if (enablePD) {
      const nRem = popBig(activeX);
      if (nRem > 0 && mRem > Math.floor(pdRatioThresh * nRem)) {
        const candidates = new Set();
        for (let j = 0; j <= k; j++) {
          const gj = curGates[j];
          if (gj === null || curLam[j] !== -1) continue;
          const lm = gj.lMask & curActive;
          const rm = gj.rMask & curActive;
          if (lm !== 0n && (lm & ~activeX) === 0n) candidates.add(lm);
          if (rm !== 0n && (rm & ~activeX) === 0n) candidates.add(rm);
        }
        let bestL = 0n;
        let bestScore = -1;
        for (const L of candidates) {
          const p = maxBitIdxBig(L);
          const bp = 1n << BigInt(p);
          const rhsMask = L ^ bp;
          let coll0 = 0;
          let coll1 = 0;
          let touch = 0;
          for (let j = 0; j <= k; j++) {
            const gj = curGates[j];
            if (gj === null || curLam[j] !== -1) continue;
            if ((gj.lMask & bp) === 0n && (gj.rMask & bp) === 0n) continue;
            touch++;
            const [lm0, lc0] = substMask(gj.lMask, gj.lConst, p, rhsMask, 0);
            const [rm0, rc0] = substMask(gj.rMask, gj.rConst, p, rhsMask, 0);
            if (affineOfGate({ lMask: lm0, lConst: lc0, rMask: rm0, rConst: rc0 }) !== null) {
              coll0++;
            }
            const [lm1, lc1] = substMask(gj.lMask, gj.lConst, p, rhsMask, 1);
            const [rm1, rc1] = substMask(gj.rMask, gj.rConst, p, rhsMask, 1);
            if (affineOfGate({ lMask: lm1, lConst: lc1, rMask: rm1, rConst: rc1 }) !== null) {
              coll1++;
            }
          }
          const score = (coll0 + coll1) * 100 + Math.min(coll0, coll1) * 50 + touch;
          if (score > bestScore) {
            bestScore = score;
            bestL = L;
          }
        }
        if (bestL !== 0n && bestScore >= 100) {
          primalCuts++;
          const b0 = applyPrimalCut(
            N, curActive, curAdj, curState, curGates, curSubst, curLam, bestL, 0, mInt, n
          );
          const b1 = applyPrimalCut(
            N, curActive, curAdj, curState, curGates, curSubst, curLam, bestL, 1, mInt, n
          );
          return (
            scale *
            (rec(k, b0.active, b0.adj, b0.state, b0.gates, b0.subst, b0.lamForced) +
              rec(k, b1.active, b1.adj, b1.state, b1.gates, b1.subst, b1.lamForced))
          );
        }
      }
    }

    const varIdx = n + k;
    const bz = 1n << BigInt(varIdx);
    const g = curGates[k];
    const forced = curLam[k];

    if (curSubst[varIdx] === null && (curActive & bz) !== 0n) {
      const u = curAdj[varIdx] & curActive;
      const lbit = Number((curState.lin >> BigInt(varIdx)) & 1n);

      if (u === 0n) {
        forcedSteps++;
        if (forced !== -1) {
          if (lbit === 1) return 0n;
          const nextActive = curActive ^ bz;
          const nextState = { lin: curState.lin & ~bz, c: curState.c };
          return scale * 2n * rec(k - 1, nextActive, curAdj, nextState, curGates, curSubst, curLam);
        }
        const nextActive = curActive ^ bz;
        const nextAdj = curAdj.slice();
        const nextState = { lin: curState.lin & ~bz, c: curState.c };
        if (lbit === 1) addAndProduct(nextAdj, nextState, g.lMask, g.lConst, g.rMask, g.rConst);
        return scale * 2n * rec(k - 1, nextActive, nextAdj, nextState, curGates, curSubst, curLam);
      }

      const p = maxBitIdxBig(u);
      const bp = 1n << BigInt(p);
      const rhsMask = u ^ bp;
      let total = 0n;

      const lamVals = forced !== -1 ? [forced] : [0, 1];
      for (const lam of lamVals) {
        const rhsConst = forced !== -1 ? lbit : lbit ^ lam;
        const nextActive = curActive ^ bz ^ bp;
        const nextAdj = curAdj.slice();
        nextAdj[varIdx] = 0n;
        let tm = u;
        while (tm > 0n) {
          const lb = tm & -tm;
          tm ^= lb;
          nextAdj[bitIdxBig(lb)] ^= bz;
        }
        const nextState = { lin: curState.lin & ~bz, c: curState.c };
        substituteVarInPoly(N, nextAdj, nextState, p, rhsMask, rhsConst);

        const nextGates = curGates.slice();
        nextGates[k] = null;
        for (let j = 0; j < k; j++) {
          const gk = nextGates[j];
          if (gk === null) continue;
          const [lm, lc] = substMask(gk.lMask, gk.lConst, p, rhsMask, rhsConst);
          const [rm, rc] = substMask(gk.rMask, gk.rConst, p, rhsMask, rhsConst);
          nextGates[j] = { lMask: lm, lConst: lc, rMask: rm, rConst: rc };
        }
        const nextSubst = curSubst.slice();
        for (let j = 0; j < k; j++) {
          if (nextSubst[n + j] !== null) {
            const [sm, sc] = substMask(
              nextSubst[n + j].mask,
              nextSubst[n + j].c,
              p,
              rhsMask,
              rhsConst
            );
            nextSubst[n + j] = { mask: sm, c: sc };
          }
        }
        if (p >= n) nextSubst[p] = { mask: rhsMask, c: rhsConst };

        if (forced === -1 && lam === 1) {
          const [lm, lc] = substMask(g.lMask, g.lConst, p, rhsMask, rhsConst);
          const [rm, rc] = substMask(g.rMask, g.rConst, p, rhsMask, rhsConst);
          addAndProduct(nextAdj, nextState, lm, lc, rm, rc);
        }
        total += 2n * rec(k - 1, nextActive, nextAdj, nextState, nextGates, nextSubst, curLam);
      }
      return scale * total;
    }

    if (forced !== -1) {
      return scale * rec(k - 1, curActive, curAdj, curState, curGates, curSubst, curLam);
    }
    let total = 0n;
    const sv = curSubst[varIdx];
    for (let lam = 0; lam <= 1; lam++) {
      const nextAdj = curAdj.slice();
      const nextState = { lin: curState.lin, c: curState.c };
      if (lam === 1) {
        nextState.lin ^= sv.mask;
        nextState.c ^= sv.c;
        addAndProduct(nextAdj, nextState, g.lMask, g.lConst, g.rMask, g.rConst);
      }
      total += rec(k - 1, curActive, nextAdj, nextState, curGates, curSubst, curLam);
    }
    return scale * total;
  }

  const totalSigned = rec(mInt - 1, active0, adj0, state0, gates0, subst0, lamForced0);
  const exactWalsh0 = totalSigned / (1n << BigInt(mInt));
  const sharpSat = Number(((1n << BigInt(n)) - exactWalsh0) / 2n);
  return {
    sharpSat,
    nodes,
    leaves,
    forcedSteps,
    collapsedGates,
    earlyPrunes,
    orPrunes,
    orForcedLams,
    syzForcedLams,
    primalCuts,
  };
}
