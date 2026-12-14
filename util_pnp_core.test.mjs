import test from "node:test";
import assert from "node:assert/strict";
import {
  certifyComplexityBarrierConstants,
  ivAdd,
  ivMul,
  ivDiv,
  ivSqrt,
  ivExact,
  ivValid,
} from "./util_interval_cert.mjs";
import {
  evaluateMLEModP,
  runSumCheckOverMLEProduct,
  permanentModP,
  determinantModP,
  computePermDetDerivativeRanks,
  computeNisanNonCommutativeRank,
  tropicalPermanentAndMaslovLimit,
} from "./util_pnp_algebra.mjs";
import {
  makeRNG,
  refuteTseitinInResXor,
  smolenskyPolyApproximationOverFp,
  exactFiniteFieldIPSRefutation,
  generateCNF,
  enumerateAllSolutions,
  analyzeSolutionGeometry,
  computeExactMCSPTable3,
  runCookMertzCatalyticTreeEval,
} from "./util_pnp_proof_and_sat.mjs";

test("IEEE-754 directed-rounding interval certifier produces valid outward enclosures", () => {
  const res = certifyComplexityBarrierConstants();
  assert.equal(res.allValid, true);
  assert.ok(res.constants.alonBoppana3Regular.lo < 2 * Math.SQRT2);
  assert.ok(res.constants.alonBoppana3Regular.hi > 2 * Math.SQRT2);
  assert.ok(res.constants.shannonLog2CircuitFractionN16S2048.hi < -10000);
  const s = ivSqrt(ivExact(2));
  const sq = ivMul(s, s);
  assert.ok(ivValid(sq) && sq[0] <= 2 && sq[1] >= 2);
  const ratio = ivDiv(ivAdd(ivExact(1), ivExact(2)), ivExact(3));
  assert.ok(ratio[0] <= 1 && ratio[1] >= 1);
});

test("Exact MLE and Sum-Check Protocol accept honest prover and catch cheating prover", () => {
  const n = 5;
  const N = 1 << n;
  const p = 65537;
  const rng = makeRNG(101);
  const A = Int32Array.from({ length: N }, () => rng.randInt(2));
  const B = Int32Array.from({ length: N }, () => rng.randInt(2));

  // Verify exact agreement of MLE on all Boolean cube vertices
  for (let x = 0; x < N; x++) {
    const pt = Array.from({ length: n }, (_, bit) => (x >> bit) & 1);
    assert.equal(evaluateMLEModP(A, n, pt, p), A[x]);
  }

  const ch = Array.from({ length: n }, () => rng.randInt(p));
  const honest = runSumCheckOverMLEProduct(A, B, n, p, ch, 0);
  assert.equal(honest.accepted, true);
  assert.equal(honest.finalClaim, honest.oracleEval);

  const cheat = runSumCheckOverMLEProduct(A, B, n, p, ch, 1);
  assert.equal(cheat.accepted, false);
});

test("Permanent vs Determinant, partial-derivative rank, Nisan non-commutative rank, and Tropical limit", () => {
  const M = [
    [1, 1, 0],
    [1, 1, 1],
    [0, 1, 1],
  ];
  assert.equal(permanentModP(M, 257), 3);
  assert.equal(determinantModP(M, 257), 256); // -1 mod 257

  const dr = computePermDetDerivativeRanks(4, 2, 257);
  assert.equal(dr.permDerivRank, 36); // C(4,2)^2 = 36
  assert.equal(dr.detDerivRank, 36);

  const nr = computeNisanNonCommutativeRank(4, 2, 257);
  assert.equal(nr.permNisanRank, 6); // C(4,2) = 6
  assert.equal(nr.detNisanRank, 6);

  const C = [
    [1, 4, 7],
    [2, 5, 3],
    [6, 1, 2],
  ];
  const trop = tropicalPermanentAndMaslovLimit(C);
  assert.equal(trop.tropicalOptimum, 5); // 1 + 3 + 1 = 5 (0->0, 1->2, 2->1)
  assert.equal(trop.sweep.every((r) => r.boundHolds), true);
});

test("Res(xor), Smolensky F_p rank, constant-field IPS, exact MCSP-3, and Cook-Mertz catalytic tree eval", () => {
  // Odd-charge 4-vertex K4 Tseitin (6 edges, degree 3)
  const edges = [
    [0, 1], [0, 2], [0, 3],
    [1, 2], [1, 3], [2, 3],
  ];
  const rows = Array.from({ length: 4 }, (_, v) => {
    const r = new Uint8Array(6);
    edges.forEach(([a, b], idx) => {
      if (a === v || b === v) r[idx] = 1;
    });
    return r;
  });
  const charges = new Uint8Array([1, 0, 0, 0]);
  const resXor = refuteTseitinInResXor(rows, charges, 6);
  assert.equal(resXor.refuted, true);
  assert.equal(resXor.certificateValid, true);

  // Smolensky: MOD_3 on n=6 over F_2 cannot be represented by deg <= 2
  const ttMod3 = new Uint8Array(64);
  for (let x = 0; x < 64; x++) {
    let w = 0;
    for (let b = 0; b < 6; b++) if ((x >> b) & 1) w++;
    ttMod3[x] = w % 3 === 0 ? 1 : 0;
  }
  const sm = smolenskyPolyApproximationOverFp(ttMod3, 6, 2, 2);
  assert.equal(sm.exactRepresentable, false);
  assert.ok(sm.excessRank > 10);

  // Finite-field IPS over F_3: sum_{i=0}^3 x_i = 2 is satisfiable; sum_{i=0}^3 3*... wait:
  // Over F_5, sum_{i=0}^3 x_i in {0,1,2,3,4} -> sum x_i = 4 is sat, but sum_{i=0}^2 x_i - 4 = 0 mod 5 is UNSAT!
  const ips = exactFiniteFieldIPSRefutation([1, 1, 1], 4, 3, 5);
  assert.equal(ips.unsatisfiable, true);
  assert.equal(ips.identityViolations, 0);
  assert.equal(ips.minIpsDegree, 3);

  // Exact MCSP table for n = 3 covers all 256 functions
  const mcsp = computeExactMCSPTable3();
  assert.equal(mcsp.allCovered, true);

  // Solution-space geometry on small 3-SAT
  const cls = generateCNF(10, 20, makeRNG(77), "3sat");
  const sols = enumerateAllSolutions(10, cls);
  const geom = analyzeSolutionGeometry(10, sols, 1);
  assert.equal(geom.sat, true);
  assert.ok(geom.solutionCount > 0);

  // Cook-Mertz catalytic tree evaluation matches naive answer with ZERO dirty register corruptions!
  const cm = runCookMertzCatalyticTreeEval(3, 2, 257, 42);
  assert.equal(cm.exactMatch, true);
  assert.equal(cm.dirtyCorruptions, 0);
  assert.ok(cm.catalyticRegistersUsed < cm.naiveRegistersUsed);
});
