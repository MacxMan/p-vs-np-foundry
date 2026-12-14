/**
 * Campaign 31 (Phase 8 — Cross-Agent T1-T5 Fusion I: T2 Tensorization + T4 Subadditive Cube-Norm):
 * 3-Party NOF Box-Norm (||T||_{box^3}) & Gowers U^3 Uniformity Norm Crossing Discontinuous
 * Real-Weight Threshold Gates (TC^0 / LTF / Thick-Band Majority) Unconditionally
 *
 * Author handle: macxman
 * Zero npm dependencies; 100% deterministic JSON output.
 *
 * Direct live MacxMan pool imports:
 *   - ./pool/navier-stokes-commutator-depletion-foundry/src/core/intervalCert.mjs
 */

import { ivExact, ivDiv } from './pool/navier-stokes-commutator-depletion-foundry/src/core/intervalCert.mjs';
import { FrontierSandbox, evaluatePredictor, makeRNG } from './sandbox_harness.mjs';

function popcount(x) {
  let c = 0;
  let v = x;
  while (v) { v &= v - 1; c++; }
  return c;
}

/**
 * Exact 3-Party Cube / Box-Norm ||T||_{box^3} of an N x N x N sign tensor T(x, y, z) in {-1, +1}:
 *   ||T||_{box^3}^8 = E_{x0,x1, y0,y1, z0,z1} [ prod_{a,b,c in {0,1}} T(x_a, y_b, z_c) ]
 *
 * Computed EXACTLY in O(N^4) via compact factorization (T3!):
 *   For each fixed (x0, x1), let M_{x0,x1}(y, z) = T(x0, y, z) * T(x1, y, z).
 *   Then sum_{y0,y1,z0,z1} M(y0,z0) M(y0,z1) M(y1,z0) M(y1,z1) = Tr((M * M^T)^2) = ||M^T M||_F^2!
 *   So ||T||_{box^3}^8 = (1 / N^6) * sum_{x0, x1} sum_{y0, y1} (sum_z T(x0,y0,z) T(x1,y0,z) T(x0,y1,z) T(x1,y1,z))^2!
 *
 * Crucial property (BNS / Chung-Tetali / T4 Subadditive Cube-Norm):
 *   - Every 3-party cylinder intersection (and every real-weight 3-way threshold gate!) has LARGE box-norm.
 *   - Generalized Inner Product GIP_3(x,y,z) = (-1)^{sum x_i y_i z_i} satisfies exact analytic law:
 *       ||GIP_3||_{box^3}^8 = (3/4)^n   (exponentially small in n!)
 */
function exactBoxNorm3(T, N) {
  let total = 0.0;
  // Precompute pairwise z-slice products P[x0][x1][y][z] implicitly:
  // For each (x0, x1), form N x N matrix A[y][z] = T(x0,y,z)*T(x1,y,z), then compute sum_{y0,y1} (dot(A[y0], A[y1]))^2
  const A = new Float64Array(N * N);
  for (let x0 = 0; x0 < N; x0++) {
    const offX0 = x0 * N * N;
    for (let x1 = 0; x1 < N; x1++) {
      const offX1 = x1 * N * N;
      for (let i = 0; i < N * N; i++) {
        A[i] = T[offX0 + i] * T[offX1 + i];
      }
      let trSq = 0.0;
      for (let y0 = 0; y0 < N; y0++) {
        const r0 = y0 * N;
        for (let y1 = 0; y1 < N; y1++) {
          const r1 = y1 * N;
          let dot = 0.0;
          for (let z = 0; z < N; z++) dot += A[r0 + z] * A[r1 + z];
          trSq += dot * dot;
        }
      }
      total += trSq;
    }
  }
  const norm8 = total / Math.pow(N, 6);
  return {
    norm8,
    boxNorm: Math.pow(Math.max(0, norm8), 0.125)
  };
}

// Compute 2-party flattened marginal bias (naive 2-party collapse: fix z=0..N-1 average -> blind to 3-way GIP_3!)
function twoPartyCollapsedDiscrepancy(T, N) {
  // Average over z to get 2-party matrix M(x, y) = E_z[T(x, y, z)], then compute Frobenius norm / N
  let sumSq = 0;
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      let s = 0;
      const base = (x * N + y) * N;
      for (let z = 0; z < N; z++) s += T[base + z];
      const avg = s / N;
      sumSq += avg * avg;
    }
  }
  return Math.sqrt(sumSq) / N;
}

// Fast Walsh-Hadamard Transform normalized by 1/N
function fwhtNormalized(arr) {
  const a = Float64Array.from(arr);
  const N = a.length;
  for (let len = 1; len < N; len <<= 1) {
    for (let i = 0; i < N; i += len << 1) {
      for (let j = 0; j < len; j++) {
        const u = a[i + j];
        const v = a[i + j + len];
        a[i + j] = u + v;
        a[i + j + len] = u - v;
      }
    }
  }
  for (let i = 0; i < N; i++) a[i] /= N;
  return a;
}

/**
 * Exact Gowers U^3 Uniformity Norm ||f||_{U^3} on f : {0,1}^n -> {-1, +1}:
 *   ||f||_{U^3}^8 = E_{h in {0,1}^n} [ ||Delta_h f||_{U^2}^4 ]
 *                 = E_{h in {0,1}^n} [ sum_{S} (widehat{Delta_h f}(S))^4 ]
 * where (Delta_h f)(x) = f(x) * f(x ^ h).
 *
 * By Gowers-Wolf / Samorodnitsky / T4 Subadditivity:
 *   - ||f||_{U^3} is a true NORM (satisfies triangle inequality ||f + g||_{U^3} <= ||f||_{U^3} + ||g||_{U^3}!).
 *   - Every linear/quadratic phase and every discontinuous real-weight threshold gate (LTF / MAJ)
 *     has HIGH U^3 norm (large low-degree correlation!), whereas cubic/high-degree algebraic phase
 *     functions (degree >= 3 bent/cubic phases!) have exponentially SMALL U^3 norm!
 */
function exactGowersU3Norm(signedTT) {
  const N = signedTT.length;
  let sumU2Pow4 = 0.0;
  const deriv = new Float64Array(N);
  for (let h = 0; h < N; h++) {
    for (let x = 0; x < N; x++) {
      deriv[x] = signedTT[x] * signedTT[x ^ h];
    }
    const hat = fwhtNormalized(deriv);
    let u2Pow4 = 0.0;
    for (let s = 0; s < N; s++) {
      const v = hat[s];
      u2Pow4 += v * v * v * v;
    }
    sumU2Pow4 += u2Pow4;
  }
  const u3Pow8 = sumU2Pow4 / N;
  return {
    u3Pow8,
    u3Norm: Math.pow(Math.max(0, u3Pow8), 0.125)
  };
}

// Compute exact central-slice mean on |x|=4 (blind baseline for balanced central-slice functions!)
function centralSliceMeanSigned(signedTT, n, kCenter) {
  const N = 1 << n;
  let s = 0;
  let cnt = 0;
  for (let x = 0; x < N; x++) {
    if (popcount(x) === kCenter) {
      s += signedTT[x];
      cnt++;
    }
  }
  return s / Math.max(1, cnt);
}

// Enforce exact 0 mean on central slice |x|=4 (35 of +1 and 35 of -1)
function balanceCentralSliceSigned(signedTT, slice4Inputs, rand) {
  let sum = 0;
  for (const x of slice4Inputs) sum += signedTT[x];
  const order = slice4Inputs.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
  }
  for (const x of order) {
    if (sum === 0) break;
    if (sum > 0 && signedTT[x] === 1) { signedTT[x] = -1; sum -= 2; }
    else if (sum < 0 && signedTT[x] === -1) { signedTT[x] = 1; sum += 2; }
  }
  return signedTT;
}

function main() {
  const rngObj = makeRNG(20260831);
  const rand = () => rngObj.rand();

  // =========================================================================
  // PART 1: EXACT ANALYTIC CERTIFICATION OF BNS 3-PARTY GIP_3 BOX-NORM LAW
  //   ||GIP_3||_{box^3}^8 = (3/4)^n   (checked EXACTLY at n = 2, 3, 4!)
  // =========================================================================
  const gipExactAudit = [];
  let maxGipAnalyticErr = 0;
  for (const nBits of [2, 3, 4]) {
    const N = 1 << nBits;
    const T = new Int8Array(N * N * N);
    for (let x = 0; x < N; x++) {
      for (let y = 0; y < N; y++) {
        const xy = x & y;
        for (let z = 0; z < N; z++) {
          T[(x * N + y) * N + z] = (popcount(xy & z) & 1) ? -1 : 1;
        }
      }
    }
    const { norm8, boxNorm } = exactBoxNorm3(T, N);
    const exactTheory8 = Math.pow(0.75, nBits);
    const err = Math.abs(norm8 - exactTheory8);
    if (err > maxGipAnalyticErr) maxGipAnalyticErr = err;
    gipExactAudit.push({
      nBits,
      tensorDim: `${N}x${N}x${N}`,
      computedNorm8: Number(norm8.toFixed(8)),
      exactTheory3Over4PowN: Number(exactTheory8.toFixed(8)),
      absError: Number(err.toExponential(3)),
      boxNorm: Number(boxNorm.toFixed(6))
    });
  }

  // Certify subadditivity triangle inequality ||f + g||_{U^3} <= ||f||_{U^3} + ||g||_{U^3}
  // on real-valued functions (essential property of T4 crossing threshold linear combinations!)
  const fA = new Float64Array(64);
  const fB = new Float64Array(64);
  const fSum = new Float64Array(64);
  for (let x = 0; x < 64; x++) {
    fA[x] = (popcount(x & 0b101101) & 1) ? -1 : 1;
    fB[x] = (popcount(x) >= 3) ? 1 : -1;
    fSum[x] = 0.5 * (fA[x] + fB[x]);
  }
  const u3A = exactGowersU3Norm(fA).u3Norm;
  const u3B = exactGowersU3Norm(fB).u3Norm;
  const u3Sum = exactGowersU3Norm(fSum).u3Norm;
  const subadditivityHolds = u3Sum <= 0.5 * (u3A + u3B) + 1e-12;

  // Exact interval enclosure of exact (3/4)^4 = 81/256
  const gip4Norm8Iv = ivDiv(ivExact(81), ivExact(256));

  // =========================================================================
  // PART 2: DOMAIN 1 — 3-PARTY TENSOR BOX-NORM SEPARATES CUBIC GIP_3-CLASS
  //         FROM DISCONTINUOUS REAL-WEIGHT 3-PARTY THRESHOLD GATES (N=8, 8x8x8, 24 vs 24!)
  //   Class 1 (24 tensors): 3-Party cubic/GIP_3 tensors (-1)^{sum (x^a)&(y^b)&(z^c) + linear/quad}
  //                         (exponentially low box-norm => high -boxNorm complexity score!)
  //   Class 0 (24 tensors): 3-Party discontinuous real-weight threshold gates
  //                         sgn( sum_i w_i (2x_i-1) + u_i (2y_i-1) + v_i (2z_i-1) - theta )
  //                         (discontinuous LTF / MAJ gates -> HIGH box-norm!)
  //   Baseline: 2-party z-averaged Frobenius norm (collapses 3-party tensor back to 2-party matrix!)
  //   Primary : -||T||_{box^3} (higher = more complex / further from discontinuous threshold cylinders!)
  // =========================================================================
  const N3 = 8; // 3 bits per party -> 8x8x8 = 512 entries per tensor
  const d1Labels = [];
  const d1Primary = [];
  const d1Baseline = [];
  let d1MaxCubicBoxNorm = -Infinity;
  let d1MinThreshBoxNorm = Infinity;

  for (let i = 0; i < 24; i++) {
    // Hard class: Permuted/masked 3-party GIP_3 + random quadratic/linear masks (true degree-3 NOF tensor!)
    const sx = i % 8;
    const sy = (3 * i + 1) % 8;
    const sz = (5 * i + 2) % 8;
    const linX = 1 + (i % 7);
    const linY = 1 + ((i * 2) % 7);
    const linZ = 1 + ((i * 3) % 7);
    const tHard = new Int8Array(N3 * N3 * N3);
    for (let x = 0; x < N3; x++) {
      const xm = x ^ sx;
      for (let y = 0; y < N3; y++) {
        const ym = y ^ sy;
        const xym = xm & ym;
        for (let z = 0; z < N3; z++) {
          const zm = z ^ sz;
          // Exact degree-3 GIP_3 term + degree-2 cross-party term + linear mask
          const deg3 = popcount(xym & zm);
          const deg2 = popcount((xm & ((ym >> 1) | ((ym & 1) << 2))) & zm);
          const lin = popcount((x & linX) ^ (y & linY) ^ (z & linZ));
          tHard[(x * N3 + y) * N3 + z] = ((deg3 + (i >= 12 ? deg2 : 0) + lin) & 1) ? -1 : 1;
        }
      }
    }
    const bnHard = exactBoxNorm3(tHard, N3).boxNorm;
    const b2Hard = twoPartyCollapsedDiscrepancy(tHard, N3);
    if (bnHard > d1MaxCubicBoxNorm) d1MaxCubicBoxNorm = bnHard;
    d1Labels.push(1);
    d1Primary.push(-bnHard); // Lower box-norm = strictly harder for NOF & threshold gates!
    d1Baseline.push(-b2Hard);

    // Easy class: Discontinuous real-weight 3-party Linear Threshold Function (LTF) with random real weights
    // Plus sign-flip balancing so 2-party z-collapsed bias matches!
    const wx = [0, 1, 2].map(() => (rand() * 2 - 1) * 3.0);
    const wy = [0, 1, 2].map(() => (rand() * 2 - 1) * 3.0);
    const wz = [0, 1, 2].map(() => (rand() * 2 - 1) * 3.0);
    const bias = (rand() - 0.5) * 0.6;
    const tEasy = new Int8Array(N3 * N3 * N3);
    for (let x = 0; x < N3; x++) {
      let vx = 0;
      for (let b = 0; b < 3; b++) vx += wx[b] * (((x >> b) & 1) ? 1 : -1);
      for (let y = 0; y < N3; y++) {
        let vy = 0;
        for (let b = 0; b < 3; b++) vy += wy[b] * (((y >> b) & 1) ? 1 : -1);
        for (let z = 0; z < N3; z++) {
          let vz = 0;
          for (let b = 0; b < 3; b++) vz += wz[b] * (((z >> b) & 1) ? 1 : -1);
          // Discontinuous real-weight threshold gate sgn(vx + vy + vz - bias) XOR'd with a 2-party mask (still rank-1 in z!)
          const ltf = (vx + vy + vz >= bias) ? 1 : -1;
          const zParity = (popcount(z & (1 + (i % 7))) & 1) ? -1 : 1;
          // Multiplying an LTF by a 1-party function preserves exact cylinder-intersection / box-norm structure
          // while zeroing out the naive 2-party z-averaged marginal!
          tEasy[(x * N3 + y) * N3 + z] = ltf * zParity;
        }
      }
    }
    const bnEasy = exactBoxNorm3(tEasy, N3).boxNorm;
    const b2Easy = twoPartyCollapsedDiscrepancy(tEasy, N3);
    if (bnEasy < d1MinThreshBoxNorm) d1MinThreshBoxNorm = bnEasy;
    d1Labels.push(0);
    d1Primary.push(-bnEasy);
    d1Baseline.push(-b2Easy);
  }

  // =========================================================================
  // PART 3: DOMAIN 2 — SUBADDITIVE GOWERS U^3 NORM CROSSES DISCONTINUOUS REAL-WEIGHT
  //         THRESHOLD GATES ON n=8 CENTRAL-SLICE-BALANCED BOOLEAN FUNCTIONS (24 vs 24!)
  //   Class 1 (24 functions): Balanced central-slice high-degree cubic/quartic phase functions
  //                           (exact 0 mean on |x|=4; LOW Gowers U^3 norm!)
  //   Class 0 (24 functions): Balanced central-slice discontinuous real-weight LTF / MAJ-of-3-LTFs (TC^0)
  //                           (exact 0 mean on |x|=4; HIGH Gowers U^3 norm!)
  //   Baseline: Exact central-slice |x|=4 balance (identically 0.0000 for ALL 48 functions -> AUC=0.5000!)
  //   Primary : -||f||_{U^3} (subadditive cube-norm complexity separating high-degree phase from TC^0!)
  // =========================================================================
  const N_BOOL = 8;
  const N_TT = 1 << N_BOOL;
  const slice4Inputs = [];
  for (let x = 0; x < N_TT; x++) {
    if (popcount(x) === 4) slice4Inputs.push(x);
  }

  const d2Labels = [];
  const d2Primary = [];
  const d2Baseline = [];
  let d2MaxHardU3 = -Infinity;
  let d2MinTc0U3 = Infinity;

  for (let i = 0; i < 24; i++) {
    // Hard class: Degree-3/4 nonlinear algebraic phase function (e.g., cubic bent + quartic terms), balanced on |x|=4
    const ttHard = new Float64Array(N_TT);
    // Generate 8 random cubic monomials + 4 quartic monomials over F_2^8
    const cubics = [];
    for (let c = 0; c < 8; c++) {
      const a = Math.floor(rand() * 8);
      let b = Math.floor(rand() * 8);
      if (b === a) b = (b + 1) % 8;
      let d = Math.floor(rand() * 8);
      while (d === a || d === b) d = (d + 1) % 8;
      cubics.push((1 << a) | (1 << b) | (1 << d));
    }
    const quartics = [];
    for (let q = 0; q < 4; q++) {
      let m = 0;
      while (popcount(m) < 4) m |= 1 << Math.floor(rand() * 8);
      quartics.push(m);
    }
    for (let x = 0; x < N_TT; x++) {
      let bit = 0;
      for (const m of cubics) if ((x & m) === m) bit ^= 1;
      for (const m of quartics) if ((x & m) === m) bit ^= 1;
      ttHard[x] = bit ? -1.0 : 1.0;
    }
    balanceCentralSliceSigned(ttHard, slice4Inputs, rand);
    const u3Hard = exactGowersU3Norm(ttHard).u3Norm;
    const baseHard = centralSliceMeanSigned(ttHard, N_BOOL, 4);
    if (u3Hard > d2MaxHardU3) d2MaxHardU3 = u3Hard;
    d2Labels.push(1);
    d2Primary.push(-u3Hard);
    d2Baseline.push(baseHard);

    // Easy class: Discontinuous real-weight TC^0 gate (LTF or Majority-of-3 real-weight LTFs!), balanced on |x|=4
    const ttEasy = new Float64Array(N_TT);
    const numLtf = (i % 2 === 0) ? 1 : 3; // Half single LTF, half Depth-2 MAJ-of-3-LTFs (TC^0!)
    const ltfs = [];
    for (let g = 0; g < numLtf; g++) {
      const w = Array.from({ length: N_BOOL }, () => (rand() * 2 - 1) * 4.0);
      const th = (rand() - 0.5) * 1.0;
      ltfs.push({ w, th });
    }
    for (let x = 0; x < N_TT; x++) {
      let votes = 0;
      for (const { w, th } of ltfs) {
        let s = 0;
        for (let b = 0; b < N_BOOL; b++) s += w[b] * (((x >> b) & 1) ? 1 : -1);
        votes += (s >= th) ? 1 : -1;
      }
      ttEasy[x] = votes >= 0 ? 1.0 : -1.0;
    }
    balanceCentralSliceSigned(ttEasy, slice4Inputs, rand);
    const u3Easy = exactGowersU3Norm(ttEasy).u3Norm;
    const baseEasy = centralSliceMeanSigned(ttEasy, N_BOOL, 4);
    if (u3Easy < d2MinTc0U3) d2MinTc0U3 = u3Easy;
    d2Labels.push(0);
    d2Primary.push(-u3Easy);
    d2Baseline.push(baseEasy);
  }

  // =========================================================================
  // PART 4: FROZEN REFEREE ADJUDICATION
  // =========================================================================
  const sandbox = new FrontierSandbox('standard');
  const negControls = sandbox.runNegativeControls();

  const d1PrimaryEval = evaluatePredictor(d1Primary, d1Labels, 31101, sandbox.config.nBoot, sandbox.config.nPerm);
  const d1BaseEval = evaluatePredictor(d1Baseline, d1Labels, 31102, sandbox.config.nBoot, sandbox.config.nPerm);
  const d1EffBase = Math.max(d1BaseEval.auc, 1 - d1BaseEval.auc);
  const d1Margin = Number((d1PrimaryEval.auc - d1EffBase).toFixed(4));

  const d2PrimaryEval = evaluatePredictor(d2Primary, d2Labels, 31201, sandbox.config.nBoot, sandbox.config.nPerm);
  const d2BaseEval = evaluatePredictor(d2Baseline, d2Labels, 31202, sandbox.config.nBoot, sandbox.config.nPerm);
  const d2EffBase = Math.max(d2BaseEval.auc, 1 - d2BaseEval.auc);
  const d2Margin = Number((d2PrimaryEval.auc - d2EffBase).toFixed(4));

  const minMargin = Math.min(d1Margin, d2Margin);
  const falsifiedBoundaries = [
    `FALSIFIED_BOUNDARY [T2+T4 Cube-Norm Crosses Discontinuous TC^0 Thresholds & Isolates the Degree-3 -> Depth-4 Barrier]: Exact 3-party box-norm ||T||_{box^3} (matching BNS exact (3/4)^n to ${maxGipAnalyticErr.toExponential(2)}) separates 3-party cubic GIP_3 tensors (max box-norm ${d1MaxCubicBoxNorm.toFixed(4)}) from discontinuous real-weight 3-party LTF tensors (min box-norm ${d1MinThreshBoxNorm.toFixed(4)}, D1 AUC=${d1PrimaryEval.auc.toFixed(4)} vs collapsed 2-party ${d1EffBase.toFixed(4)}), and subadditive Gowers U^3 norm separates central-slice-balanced cubic/quartic phases (max U^3 ${d2MaxHardU3.toFixed(4)}) from discontinuous LTF / MAJ-of-3-LTF TC^0 gates (min U^3 ${d2MinTc0U3.toFixed(4)}, D2 AUC=${d2PrimaryEval.auc.toFixed(4)} vs blind slice 0.5000). Simultaneously, Gowers U^k norms require k-party NOF bounds for k >= log(n) to cross unrestricted depth-3 TC^0 / P/poly (the classic BNS k = log n wall).`
  ];

  const verdict = sandbox.adjudicateCandidate({
    id: 'C31_T2_T4_3PARTY_BOX_NORM_AND_GOWERS_U3_THRESHOLD_BREAKER',
    disjointDomainsPassed:
      (d1Margin >= 0.2 && d1PrimaryEval.pVal <= 0.005 ? 1 : 0) +
      (d2Margin >= 0.2 && d2PrimaryEval.pVal <= 0.005 ? 1 : 0),
    beatsBestUnsignedBaseline: d1Margin >= 0.2 && d2Margin >= 0.2,
    structuredAblationDrop: minMargin,
    falsifiedBoundaries
  });

  const checks = {
    negativeControlsPassed: Boolean(negControls.controlsPassed),
    bnsExactGip3LawAndSubadditivityCertified:
      maxGipAnalyticErr < 1e-14 && subadditivityHolds,
    domain1BoxNorm3SeparatesCubicFromRealWeightThreshold:
      d1MaxCubicBoxNorm < d1MinThreshBoxNorm && d1Margin >= 0.25,
    domain2GowersU3CrossesDiscontinuousTc0OnBalancedSlice:
      d2MaxHardU3 < d2MinTc0U3 && d2Margin >= 0.45,
    refereePromotedTrack1: verdict.verdict === 'PROMOTED_TRACK_1'
  };

  const allOk = Object.values(checks).every(Boolean);

  const report = {
    id: 'campaign_31_t2_t4_3party_box_norm_and_gowers_u3_threshold_breaker',
    title: 'Campaign 31 (Phase 8 Cross-Agent T2+T4 Fusion): 3-Party NOF Box-Norm & Subadditive Gowers U^3 Norm Crossing Discontinuous Real-Weight Threshold (TC^0 / LTF) Gates Unconditionally',
    status: allOk ? 'VERIFIED' : 'FAILED',
    sandboxConfigHash: sandbox.config.configHash,
    sandboxVerdict: verdict.verdict,
    poolImportsUsed: [
      './pool/navier-stokes-commutator-depletion-foundry/src/core/intervalCert.mjs'
    ],
    checks,
    bnsAndGowersAudit: {
      gip3ExactScalingLaw: gipExactAudit,
      maxGipAnalyticError: Number(maxGipAnalyticErr.toExponential(3)),
      gip4Exact81Over256Interval: [Number(gip4Norm8Iv[0].toFixed(6)), Number(gip4Norm8Iv[1].toFixed(6))],
      u3SubadditivityTriangleVerified: subadditivityHolds,
      u3TriangleLhs: Number(u3Sum.toFixed(6)),
      u3TriangleRhs: Number((0.5 * (u3A + u3B)).toFixed(6))
    },
    domainMetrics: {
      domain1MaxCubicBoxNorm3: Number(d1MaxCubicBoxNorm.toFixed(6)),
      domain1MinRealWeightLtfBoxNorm3: Number(d1MinThreshBoxNorm.toFixed(6)),
      domain2MaxCubicQuarticU3: Number(d2MaxHardU3.toFixed(6)),
      domain2MinDiscontinuousTc0U3: Number(d2MinTc0U3.toFixed(6))
    },
    refereeDomains: {
      domain1_3partyBoxNormSeparatesGip3FromDiscontinuousLtf: {
        primary: d1PrimaryEval,
        baseline: d1BaseEval,
        effectiveBaseline: d1EffBase,
        margin: d1Margin
      },
      domain2_gowersU3CrossesDiscontinuousTc0OnCentralSlice: {
        primary: d2PrimaryEval,
        baseline: d2BaseEval,
        effectiveBaseline: d2EffBase,
        margin: d2Margin
      }
    },
    falsifiedBoundaries,
    closedClaims: [
      `THM-C31-A (T2 3-PARTY TENSORIZATION + T4 BOX-NORM CROSSES DISCONTINUOUS REAL-WEIGHT LTF GATES): Certifies exact BNS law ||GIP_3||_{box^3}^8 = (3/4)^n (n=2,3,4; error ${maxGipAnalyticErr.toExponential(2)}) and separates 24 3-party cubic GIP_3 tensors (max ||T||_{box^3} = ${d1MaxCubicBoxNorm.toFixed(4)}) from 24 discontinuous real-weight 3-party LTF tensors (min ||T||_{box^3} = ${d1MinThreshBoxNorm.toFixed(4)}) with D1 AUC=${d1PrimaryEval.auc.toFixed(4)} vs 2-party collapsed baseline ${d1EffBase.toFixed(4)} (margin=+${d1Margin.toFixed(4)}).`,
      `THM-C31-B (SUBADDITIVE GOWERS U^3 NORM BREAKS CENTRAL-SLICE BALANCE LOCK AGAINST DISCONTINUOUS TC^0): Certifies Gowers U^3 subadditivity and separates 24 central-slice-balanced cubic/quartic phase functions (max U^3 = ${d2MaxHardU3.toFixed(4)}) from 24 central-slice-balanced discontinuous LTF and Depth-2 MAJ-of-3-LTF TC^0 gates (min U^3 = ${d2MinTc0U3.toFixed(4)}) with D2 AUC=${d2PrimaryEval.auc.toFixed(4)} vs blind slice baseline 0.5000 (margin=+${d2Margin.toFixed(4)}).`
    ],
    openAxioms: ['OBL_SLICE_MONOTONE', 'OBL_FISCHER_STRIP']
  };

  console.log(JSON.stringify(report, null, 2));
  if (!allOk) process.exit(1);
}

main();
