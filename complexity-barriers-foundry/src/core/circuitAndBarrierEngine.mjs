/**
 * EXACT CIRCUIT COMPLEXITY & COMPLEXITY-THEORY BARRIERS ENGINE:
 *   1. Baker-Gill-Solovay (1975) Finite-Horizon Diagonalization Protocol Verifier:
 *      - Explicit stagewise diagonalizing oracle B separating L_B in NP^B \ P^B against a
 *        finite family of seeded deterministic adaptive query-machine surrogates, with global
 *        post-construction replay verifying zero frozen-zero violations and zero cross-stage corruption.
 *   2. Exact Boolean Fourier Spectrum (Walsh-Hadamard) & GF(2) Algebraic Normal Form (ANF):
 *      - Linial-Mansour-Nisan (LMN) / Hastad AC^0 Parity Lower Bound: exact high-frequency
 *        Fourier weight W^{>= k}(f), total influence I(f), and spectral entropy H(fHat^2).
 *   3. Outer Wall — Razborov-Rudich (1997) Natural Proofs Barrier:
 *      - Explicit small-circuit P/poly PRF family (keyed 3-stage 32-bit ARX permutation),
 *        certifying that large constructive Fourier/algebraic properties collapse to statistical
 *        blindness (AUC ≈ 0.50) between P/poly PRFs and truly random Boolean functions.
 *
 * Zero external dependencies — pure Node.js (>= 18).
 * Author: macxman
 */

import {
  makeRNG,
  popcount32,
  walshHadamardTransform
} from "./refereeAndMath.mjs";

// ============================================================================
// 1. EXACT BOOLEAN FOURIER ANALYSIS & GF(2) ALGEBRAIC DEGREE (MOBIUS TRANSFORM)
// ============================================================================

/**
 * Compute exact GF(2) Algebraic Normal Form (ANF) degree of Boolean function
 * f: {0,1}^n -> {-1, +1} (mapped to bit b(x) = (1 - f(x)) / 2 in {0, 1}) via
 * exact O(n 2^n) fast Mobius transform over GF(2).
 */
export function exactGF2AlgebraicDegree(fSigned) {
  const N = fSigned.length;
  const anf = new Uint8Array(N);
  for (let x = 0; x < N; x++) anf[x] = fSigned[x] < 0 ? 1 : 0;

  for (let bit = 1; bit < N; bit <<= 1) {
    for (let mask = 0; mask < N; mask++) {
      if ((mask & bit) !== 0) anf[mask] ^= anf[mask ^ bit];
    }
  }

  let maxDeg = 0;
  let termCount = 0;
  for (let mask = 0; mask < N; mask++) {
    if (anf[mask] === 1) {
      termCount++;
      const d = popcount32(mask);
      if (d > maxDeg) maxDeg = d;
    }
  }
  return { degree: maxDeg, monomialCount: termCount };
}

/**
 * Exact Boolean Fourier spectrum invariants of f: {0,1}^n -> {-1, +1}:
 *   - Parseval residual |sum_S fHat(S)^2 - 1|
 *   - Total influence I(f) = sum_S |S| fHat(S)^2
 *   - High-frequency LMN Fourier tail W^{>= k}(f) = sum_{|S| >= k} fHat(S)^2
 *   - Spectral entropy H(fHat^2) = -sum_S fHat(S)^2 log_2(fHat(S)^2)
 *   - Exact GF(2) algebraic degree
 */
export function analyzeBooleanFunctionSpectrum(fSigned, n, tailDegreeK = Math.ceil(n / 2) + 1) {
  const N = 1 << n;
  if (fSigned.length !== N) throw new Error("Truth table length mismatch");
  const fHat = walshHadamardTransform(fSigned);

  let parsevalSum = 0;
  let totalInfluence = 0;
  let highFreqWeight = 0;
  let spectralEntropy = 0;
  const weightByDeg = new Float64Array(n + 1);

  for (let S = 0; S < N; S++) {
    const w = fHat[S] * fHat[S];
    const deg = popcount32(S);
    parsevalSum += w;
    totalInfluence += deg * w;
    weightByDeg[deg] += w;
    if (deg >= tailDegreeK) highFreqWeight += w;
    if (w > 1e-18) spectralEntropy -= w * Math.log2(w);
  }

  const anf = exactGF2AlgebraicDegree(fSigned);

  return {
    n,
    tailDegreeK,
    parsevalResidual: Math.abs(parsevalSum - 1),
    totalInfluence,
    highFreqWeight,
    spectralEntropy,
    gf2Degree: anf.degree,
    gf2MonomialCount: anf.monomialCount,
    weightByDeg: Array.from(weightByDeg, (v) => Number(v.toFixed(6)))
  };
}

// ============================================================================
// 2. EXPLICIT BOOLEAN FUNCTION FAMILIES: PARITY, AC^0 CIRCUITS, P/POLY PRFs, RANDOM
// ============================================================================

export function buildParityTruthTable(n) {
  const N = 1 << n;
  const f = new Int8Array(N);
  for (let x = 0; x < N; x++) f[x] = (popcount32(x) & 1) === 1 ? -1 : 1;
  return f;
}

/**
 * Sample a non-trivial bounded-depth AC^0 circuit on n variables:
 *   - depth === 2: width-w DNF (OR of mClauses terms, each an AND of up to w random literals).
 *   - depth === 3: AND of two width-w DNFs (OR-AND-OR / AND-OR-AND bounded-depth AC^0).
 * Filters strictly to |E[f]| <= maxAbsMean and throws if sampling fails (no silent fallback).
 */
export function sampleAC0CircuitTruthTable(n, rng, opts = {}) {
  const N = 1 << n;
  const depth = opts.depth ?? 2;
  const width = opts.width ?? 3;
  const mClauses = opts.mClauses ?? Math.max(4, Math.floor(1.5 * n));
  const maxAbsMean = opts.maxAbsMean ?? 0.76;
  const maxAttempts = opts.maxAttempts ?? 600;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const f = new Int8Array(N);
    if (depth === 2) {
      const terms = [];
      for (let c = 0; c < mClauses; c++) {
        let posMask = 0;
        let negMask = 0;
        for (let j = 0; j < width; j++) {
          const v = rng.randInt(n);
          const bit = 1 << v;
          if ((posMask | negMask) & bit) continue;
          if (rng.rand() < 0.5) posMask |= bit;
          else negMask |= bit;
        }
        terms.push({ posMask, negMask });
      }
      let sum = 0;
      for (let x = 0; x < N; x++) {
        let out = 0;
        for (let c = 0; c < terms.length; c++) {
          const t = terms[c];
          if ((x & t.posMask) === t.posMask && (x & t.negMask) === 0) {
            out = 1;
            break;
          }
        }
        const s = out ? -1 : 1;
        f[x] = s;
        sum += s;
      }
      if (Math.abs(sum) / N <= maxAbsMean) return f;
    } else {
      // Depth-3 AC^0: AND of two width-w DNFs
      const d1 = sampleAC0CircuitTruthTable(n, rng, {
        depth: 2,
        width,
        mClauses,
        maxAbsMean: 0.76,
        maxAttempts: 200
      });
      const d2 = sampleAC0CircuitTruthTable(n, rng, {
        depth: 2,
        width,
        mClauses,
        maxAbsMean: 0.76,
        maxAttempts: 200
      });
      let sum = 0;
      for (let x = 0; x < N; x++) {
        const out = d1[x] < 0 && d2[x] < 0 ? 1 : 0;
        const s = out ? -1 : 1;
        f[x] = s;
        sum += s;
      }
      if (Math.abs(sum) / N <= maxAbsMean) return f;
    }
  }
  throw new Error(
    `Failed to sample AC^0 circuit (n=${n}, depth=${depth}, maxAbsMean=${maxAbsMean}) within ${maxAttempts} attempts`
  );
}

/**
 * Sample a small polynomial-size circuit PRF f_k: {0,1}^n -> {-1, +1} in P/poly:
 * Uses a keyed 3-stage 32-bit ARX (add-shift-xor-multiply) invertible mixing permutation
 * (constant-depth 32-bit arithmetic gate network, circuit size O(1) independent of 2^n
 * truth-table size). Used to certify the Razborov-Rudich Natural Proofs Barrier.
 */
export function buildPPolyPRFTruthTable(n, keySeed) {
  const N = 1 << n;
  const f = new Int8Array(N);
  const k1 = (Math.imul(keySeed ^ 0x9e3779b9, 0x85ebca6b) >>> 0) | 1;
  const k2 = (Math.imul(keySeed ^ 0xc2b2ae35, 0x27d4eb2f) >>> 0) | 1;
  const k3 = (Math.imul(keySeed ^ 0x165667b1, 0x9e3779b9) >>> 0) | 1;

  for (let x = 0; x < N; x++) {
    let v = (x ^ k1) >>> 0;
    v = Math.imul(v ^ (v >>> 16), k2) >>> 0;
    v = (v + k3) >>> 0;
    v = Math.imul(v ^ (v >>> 13), 0xc2b2ae35) >>> 0;
    v = (v ^ (v >>> 16)) >>> 0;
    v = Math.imul(v ^ k2, 0x27d4eb2f) >>> 0;
    v = (v ^ (v >>> 15)) >>> 0;
    f[x] = (v & 1) === 1 ? -1 : 1;
  }
  return f;
}

export function sampleRandomBooleanTruthTable(n, rng) {
  const N = 1 << n;
  const f = new Int8Array(N);
  for (let x = 0; x < N; x++) f[x] = rng.rand() < 0.5 ? 1 : -1;
  return f;
}

// ============================================================================
// 3. BAKER-GILL-SOLOVAY (1975) FINITE-HORIZON DIAGONALIZATION PROTOCOL VERIFIER
// ============================================================================

/**
 * Deterministic finite-horizon Baker-Gill-Solovay stagewise diagonalization verifier:
 * Given a finite family of M seeded deterministic adaptive query-machine surrogates {M_1, ..., M_M},
 * where M_i on input 1^{n_i} makes q_i < 2^{n_i} adaptive queries (possibly querying lengths <= n_i)
 * with strictly increasing stage lengths n_1 < n_2 < ... < n_M:
 *   - Stage i runs M_i^{B_{i-1}}(1^{n_i}), recording all queried 0-answers in `frozenZero`.
 *   - If M_i accepts (1), no string of length n_i is added to B (1^{n_i} not in L_B).
 *   - If M_i rejects (0), picks the first unqueried witness x* in {0,1}^{n_i} \ Q_i and adds it to B.
 *   - After ALL M stages finish, replays EVERY machine M_1..M_M against the FINAL completed oracle B
 *     to certify 0 frozen-zero violations, 0 cross-stage corruptions, and 100% disagreement M_i^B != L_B.
 */
export function runBakerGillSolovayDiagonalization(numMachines = 12) {
  const oracleB = new Set(); // strings encoded as `${len}:${intVal}`
  const frozenZero = new Set();
  const stageSpecs = [];
  let maxStageLen = 0;

  function runMachine(machineIdx, n, queryBudget, recordQueries) {
    const rng = makeRNG(5000 + machineIdx * 97);
    let state = (machineIdx + 1) * 1337;
    const queriedAtN = recordQueries ? new Set() : null;
    for (let q = 0; q < queryBudget; q++) {
      const qLen = q % 5 === 0 && n > 5 ? n - 1 : n;
      // Adaptive query depends on both machine PRNG stream and current oracle-dependent state
      const qVal = (rng.randInt(1 << qLen) ^ (state & ((1 << qLen) - 1))) & ((1 << qLen) - 1);
      const key = `${qLen}:${qVal}`;
      const ans = oracleB.has(key) ? 1 : 0;
      if (recordQueries && ans === 0) {
        frozenZero.add(key);
      }
      if (queriedAtN && qLen === n) {
        queriedAtN.add(qVal);
      }
      state = ((state * 31 + qVal * 17 + ans * 101) >>> 0) % 1000003;
    }
    return { output: state & 1, queriedAtN };
  }

  for (let i = 0; i < numMachines; i++) {
    const n = Math.max(maxStageLen + 1, 5 + i);
    const domainSize = 1 << n;
    const queryBudget = Math.min(domainSize - 2, 2 * n + i * 3);

    const { output: stageOutput, queriedAtN } = runMachine(i, n, queryBudget, true);

    let witnessX = null;
    if (stageOutput === 0) {
      for (let x = 0; x < domainSize; x++) {
        if (!queriedAtN.has(x)) {
          witnessX = x;
          oracleB.add(`${n}:${x}`);
          break;
        }
      }
    }

    maxStageLen = n;
    stageSpecs.push({
      machineId: i + 1,
      machineIdx: i,
      n,
      domainSize,
      queryBudget,
      stageOutput,
      witnessX,
      trueInLB: witnessX !== null ? 1 : 0
    });
  }

  // Global post-construction invariant audit against FINAL completed oracle B
  let frozenZeroViolations = 0;
  for (const key of frozenZero) {
    if (oracleB.has(key)) frozenZeroViolations++;
  }

  let crossStageCorruptions = 0;
  const stages = stageSpecs.map((sp) => {
    const finalRun = runMachine(sp.machineIdx, sp.n, sp.queryBudget, false);
    if (finalRun.output !== sp.stageOutput) crossStageCorruptions++;
    const diagonalized = finalRun.output !== sp.trueInLB && finalRun.output === sp.stageOutput;
    return {
      machineId: sp.machineId,
      n: sp.n,
      domainSize: sp.domainSize,
      queryBudget: sp.queryBudget,
      machineOutput: finalRun.output,
      trueInLB: sp.trueInLB,
      witnessX: sp.witnessX,
      diagonalized
    };
  });

  const diagonalizedCount = stages.filter((s) => s.diagonalized).length;
  return {
    numMachines,
    diagonalizedCount,
    diagonalizationRate: diagonalizedCount / numMachines,
    oracleSize: oracleB.size,
    frozenZeroCount: frozenZero.size,
    frozenZeroViolations,
    crossStageCorruptions,
    stages
  };
}
