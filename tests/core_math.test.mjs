import test from 'node:test';
import assert from 'node:assert/strict';
import { bitIdxBig, maxBitIdxBig, parityBig, pop32, popBig } from '../src/bits.mjs';
import { bruteSharpSat, buildClique3K5, buildDenseXorExpander, buildDet3F2, buildMaj3Compose, buildRandom2SatCircuit, evalCircuit } from '../src/circuits.mjs';
import { dicksonGaussSum, nullspaceBasis, upperTriQuad, verifyLinearAveragedSupportIdentity } from '../src/dicksonArf.mjs';
import { runTsre } from '../src/tsre.mjs';
import { runQuadricPortalSharpSat } from '../src/quadricPortal.mjs';
import { verifyC70DualOn81x81, verifyMaj3DistanceConvolution, verifyUnprunedCovPair } from '../src/maj3Formula.mjs';
import { anfOf, cubicInvariants, exteriorWedgeKernelDim6, mcPhPlusExact, proveDet3McLowerBound, quadSympRankFromAnf } from '../src/mcBounds.mjs';
import { ivExact, ivAdd, ivMul } from '../src/core/intervalCert.mjs';
import { evaluatePredictor } from '../src/core/sandboxHarness.mjs';
import {
  buildUltimateAdv,
  evalRawBrute,
  unifiedSharpSatExact,
} from '../src/b2LinearSharpSat.mjs';
import {
  proveHc4BoolMcExact4,
  verifyMcspMcLe1Decider,
} from '../src/exteriorHcAndMcsp.mjs';
import {
  verifyCcz8TermIdentity,
  verifyCs2Rank3Exact,
  verifyKStarRealClifford,
} from '../src/cliffordExtent.mjs';

test('bits primitives handle 32-bit and BigInt masks accurately', () => {
  assert.equal(pop32(0b101101), 4);
  assert.equal(popBig((1n << 40n) | (1n << 3n) | 1n), 3);
  assert.equal(parityBig((1n << 50n) | 1n), 0);
  assert.equal(parityBig((1n << 50n) | (1n << 12n) | 1n), 1);
  assert.equal(bitIdxBig(1n << 45n), 45);
  assert.equal(maxBitIdxBig((1n << 45n) | (1n << 5n)), 45);
});

test('upperTriQuad and nullspaceBasis match exact F_2 algebra', () => {
  // Q(v) = v_0 * v_1 + v_2 * v_3
  const adj = [2n, 1n, 8n, 4n];
  assert.equal(upperTriQuad(adj, 0b0011n), 1);
  assert.equal(upperTriQuad(adj, 0b1111n), 0);
  assert.equal(upperTriQuad(adj, 0b0101n), 0);

  // w in nullspace of [v_0 + v_1, v_2] on 4 vars -> spanned by v_0+v_1 and v_3
  const basis = nullspaceBasis([0b0011n, 0b0100n], 0b1111n);
  assert.equal(basis.length, 2);
  for (const b of basis) {
    assert.equal(parityBig(b & 0b0011n), 0);
    assert.equal(parityBig(b & 0b0100n), 0);
  }
});

test('dicksonGaussSum matches brute-force exponential sum on small quadratic', () => {
  // Q(x) = x_0 x_1 + x_2
  const adj = [2n, 1n, 0n];
  const resZero = dicksonGaussSum(3, adj, 4n, 0, 7n);
  assert.equal(resZero.nonZero, false);

  // Q(x) = x_0 x_1 + x_0 x_2 + x_2 x_3 + 1
  const adj2 = [0b0110n, 0b0001n, 0b1001n, 0b0100n];
  let brute = 0;
  for (let x = 0; x < 16; x++) {
    const q = (((x >> 0) & 1) & ((x >> 1) & 1)) ^ (((x >> 0) & 1) & ((x >> 2) & 1)) ^ (((x >> 2) & 1) & ((x >> 3) & 1)) ^ 1;
    brute += q ? -1 : 1;
  }
  const res = dicksonGaussSum(4, adj2, 0n, 1, 15n);
  assert.equal(res.nonZero, true);
  assert.equal(res.sign * (1 << res.log2Abs), brute);
});

test('dual-Lagrange support identity holds exactly on dense XOR expander', () => {
  const circ = buildDenseXorExpander(4, 3, 12345);
  const res = verifyLinearAveragedSupportIdentity(circ);
  assert.equal(res.exactMatch, true);
  assert.equal(res.empiricalSum, res.theoreticalSum);
});

test('TSRE and TSRE-OR match brute-force #SAT on structured and random circuits', () => {
  for (const circ of [
    buildMaj3Compose(1),
    buildMaj3Compose(2),
    buildDet3F2(),
    buildDenseXorExpander(7, 8, 5555),
  ]) {
    const brute = bruteSharpSat(circ);
    assert.equal(runTsre(circ, { enableCollapse: false, enableOR: false }).sharpSat, brute);
    assert.equal(runTsre(circ, { enableCollapse: true, enableOR: false }).sharpSat, brute);
    assert.equal(runTsre(circ, { enableCollapse: true, enableOR: true }).sharpSat, brute);
  }
});

test('cubicInvariants and MC_PH+ detect irreducible cubic and quadratic half-rank', () => {
  // x0 x1 + x2 x3 -> quadratic half-rank 2
  const ttQ = new Uint8Array(16);
  for (let x = 0; x < 16; x++) ttQ[x] = (((x & 1) && (x & 2)) ? 1 : 0) ^ (((x & 4) && (x & 8)) ? 1 : 0);
  const aq = anfOf(ttQ, 4);
  assert.equal(aq.deg, 2);
  assert.equal(quadSympRankFromAnf(aq.a, 4), 2);
  assert.equal(mcPhPlusExact(ttQ, 4, 4), 2);

  // Reducible cubic x0 x1 x2 -> flattenRank 3, maxHalfRank 1
  const ttR = new Uint8Array(16);
  for (let x = 0; x < 16; x++) ttR[x] = (x & 7) === 7 ? 1 : 0;
  const ar = anfOf(ttR, 4);
  const invR = cubicInvariants(ar.a, 4);
  assert.equal(invR.flattenRank, 3);
  assert.equal(invR.maxHalfRank, 1);
  assert.equal(invR.mcAtLeast3, false);
});

test('intervalCert and sandboxHarness operate cleanly', () => {
  const a = ivExact(3);
  const b = ivExact(5);
  const prod = ivMul(ivAdd(a, b), b);
  assert.equal(prod[0] <= 40 && prod[1] >= 40, true);

  const scores = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30];
  const labels = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  const res = evaluatePredictor(scores, labels, 77, 200, 200);
  assert.equal(res.auc, 1);
  assert.equal(res.pVal < 0.05, true);
});

test('Quadric-Portal matches brute-force #SAT on structured and dense circuits', () => {
  for (const circ of [buildMaj3Compose(1), buildMaj3Compose(2), buildDet3F2(), buildDenseXorExpander(6, 6, 7001)]) {
    assert.equal(runQuadricPortalSharpSat(circ, 16384).sharpSat, bruteSharpSat(circ));
  }
});

test('C70 81x81 dual, covPair a+b<=9, and 3-block convolution match exact proofs', () => {
  const dual = verifyC70DualOn81x81();
  assert.equal(dual.exactMatch2241_140, true);
  assert.equal(dual.maxSubRectPos, 10.5);
  assert.equal(dual.maxSubRectNeg, 0);

  const cp = verifyUnprunedCovPair();
  assert.equal(cp.covPair_3_3, 4);
  assert.equal(cp.covPair_4_3, 4);
  assert.equal(cp.covPair_4_4, 4);
  assert.equal(cp.covPair_5_3, 6);
  assert.equal(cp.covPair_5_4, 6);
  assert.equal(cp.covPair_6_3, 6);
  assert.equal(cp.cov2_10_8_analytical, 36);
  assert.equal(cp.cov2_11_9_p443, 36);
  assert.equal(cp.cov2_12_9_zeroImport, 48);

  const conv = verifyMaj3DistanceConvolution();
  assert.equal(conv.exact8N3Match, true);
});

test('TSRE-Hybrid crushes CLIQUE_3(K_5) and random #2-SAT with exact #SAT', () => {
  const c5 = buildClique3K5();
  const r5 = runTsre(c5, { enableCollapse: true, enableOR: true, enablePD: true, pdRatioThresh: 1.22 });
  assert.equal(r5.sharpSat, bruteSharpSat(c5));
  assert.equal(r5.nodes < 1024, true);

  const sat = buildRandom2SatCircuit(10, 20, 3004);
  const rs = runTsre(sat, { enableCollapse: true, enableOR: true, enablePD: true, pdRatioThresh: 1.22 });
  assert.equal(rs.sharpSat, bruteSharpSat(sat));
  assert.equal(rs.nodes < 512, true);
});

test('Lefschetz wedge kernel and unconditional MC(DET_3(F2)) >= 6 hold', () => {
  assert.equal(exteriorWedgeKernelDim6(2).kerDim, 9);
  assert.equal(exteriorWedgeKernelDim6(4).kerDim, 5);
  assert.equal(exteriorWedgeKernelDim6(6).kerDim, 1);

  const det3 = buildDet3F2();
  const tt9 = new Uint8Array(512);
  for (let x = 0; x < 512; x++) tt9[x] = evalCircuit(det3, x);
  const proof = proveDet3McLowerBound(tt9);
  assert.equal(proof.rootMcLb, 5);
  assert.equal(proof.bothSidesFlatGe8, 511);
  assert.equal(proof.unconditionalMcLowerBound, 6);
});

test('unifiedSharpSatExact matches brute-force #SAT on UltimateAdv (2N & 4N)', () => {
  for (const numNands of [2, 4]) {
    for (let seed = 1; seed <= 3; seed++) {
      const n = 9;
      const raw = buildUltimateAdv(n, Math.round(n * 4.8), 44000 + numNands * 100 + seed * 17, numNands);
      assert.equal(unifiedSharpSatExact(n, raw), evalRawBrute(n, raw, null));
    }
  }
});

test('proveHc4BoolMcExact4 proves C_AND^{Bool}(HC_4) = 4 without sampling', () => {
  const res = proveHc4BoolMcExact4();
  assert.equal(res.proved, true);
  assert.equal(res.exactBoolMc, 4);
  assert.equal(res.circuitErrors, 0);
  assert.equal(res.exteriorDivisors, 0);
  assert.equal(res.affineHyperplaneDropsTo3, 0);
});

test('verifyMcspMcLe1Decider is exact on all 65,536 k=4 TTs and k=5 S_1^(5)', () => {
  const res = verifyMcspMcLe1Decider();
  assert.equal(res.ok, true);
  assert.equal(res.k4Errors, 0);
  assert.equal(res.k5YesErrors, 0);
  assert.equal(res.k5RandErrors, 0);
  assert.equal(res.k5QuadErrors, 0);
});

test('Real-Clifford identities and |CS>^2 rank-3 decomposition hold exactly', () => {
  assert.equal(verifyCcz8TermIdentity().ok, true);
  assert.equal(verifyKStarRealClifford(4).ok, true);
  const cs2 = verifyCs2Rank3Exact();
  assert.equal(cs2.ok, true);
  assert.equal(cs2.rank, 3);
  assert.equal(cs2.maxAmplitudeError < 1e-15, true);
});
