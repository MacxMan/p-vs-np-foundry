/**
 * witnesses/W03_maj3_formula_bounds.mjs
 *
 * Theorem 3 (Verified 2241/140 Dual, Unpruned covPair=4, Refuted Legacy Tensor Claim,
 *            Self-Contained MAJ_3^{o3} >= 54, and Rescued MAJ_3^{o3} >= 67):
 *   1. Verifies C70 signed dual LP 2241/140 directly on the FULL 81x81 MAJ_3^{o2}|_core
 *      matrix across all 18 literals in exact BigInt arithmetic.
 *   2. Verifies covPair(3,3) = covPair(4,3) = covPair(4,4) = 4 via TRUE unpruned 2-block DP
 *      (zero subsumption pruning) and derives cov2(10,8) <= 36 and cov2(11,9)|_{(4,4,3)} <= 36.
 *   3. Refutes legacy R_3 = 4 * (2241/140) = 2241/35 tensor justification
 *      (4 * chi_frac(MAJ_3) = 18.0 > 16.7247421).
 *   4. Computes BOTH:
 *      - self-contained zero-imported-table MAJ_3^{o3} >= 54 (using ONLY u2, 2241/140, R_3=64), and
 *      - rescued MAJ_3^{o3} >= 67 (using small-leaf v1 C87/C90 cov2(4..11) table + proved R_3=64 & R_3_flat).
 */

import {
  auditLegacyTensorRefutation,
  buildMaj3O2Core,
  cov2Pure,
  cov2Tightened,
  evalMaj3O3WithDual,
  verifyC70DualOn81x81,
  verifyUnprunedCovPair,
} from '../src/maj3Formula.mjs';

const { u2 } = buildMaj3O2Core();
const expectedU2 = [0, 0, 0, 0, 3, 9, 27, 27, 45, 81];
const u2Exact = u2.length === expectedU2.length && u2.every((v, i) => v === expectedU2[i]);

const c70DualAudit = verifyC70DualOn81x81();
const covPairAudit = verifyUnprunedCovPair();
const covPairExact =
  covPairAudit.covPair_3_3 === 4 &&
  covPairAudit.covPair_4_3 === 4 &&
  covPairAudit.covPair_4_4 === 4 &&
  covPairAudit.cov2_10_8_analytical === 36 &&
  covPairAudit.cov2_11_9_p443 === 36;

const legacyRefutation = auditLegacyTensorRefutation();

const Q3 = 199290n;
const rFlatNum = 64n * Q3 * (Q3 + 1n) + 15n;
const rFlatDen = Q3 * (Q3 + 1n);

const selfContainedR3_64 = evalMaj3O3WithDual(64n, 1n, u2, cov2Pure);
const selfContainedFlatR3 = evalMaj3O3WithDual(rFlatNum, rFlatDen, u2, cov2Pure);

const rescuedPlainR3_64 = evalMaj3O3WithDual(64n, 1n, u2, cov2Tightened);
const rescuedFlatR3 = evalMaj3O3WithDual(rFlatNum, rFlatDen, u2, cov2Tightened);

const ok =
  u2Exact &&
  c70DualAudit.exactMatch2241_140 &&
  covPairExact &&
  legacyRefutation.refuted &&
  selfContainedR3_64.minTotalAcrossL1_8to33 >= 54 &&
  selfContainedFlatR3.minTotalAcrossL1_8to33 >= 54 &&
  rescuedPlainR3_64.minTotalAcrossL1_8to33 >= 67 &&
  rescuedFlatR3.minTotalAcrossL1_8to33 >= 67;

console.log(
  JSON.stringify({
    id: 'W03_MAJ3_FORMULA_BOUNDS',
    claimType: 'PROVED_BOUND_WITH_BUG_RESCUE',
    status: ok ? 'VERIFIED' : 'FALSIFIED',
    u2Exact,
    u2,
    c70DualAudit,
    covPairAudit,
    covPairExact,
    legacyRefutation,
    selfContainedZeroTable: {
      note: 'Uses ONLY freshly computed u2, verified 2241/140 dual, and R_3 = 64 / R_3_flat (no cov2(4..11) table).',
      r3_64: selfContainedR3_64,
      r3_flat: selfContainedFlatR3,
    },
    rescuedWithSmallLeafTable: {
      note: 'Combines proved R_3 = 64 / R_3_flat with v1 C87/C90 small-leaf cov2(4..11) caps (l=10,k=8 and (4,4,3) of l=11,k=9 re-proved above).',
      r3_64: rescuedPlainR3_64,
      r3_flat: rescuedFlatR3,
    },
  })
);
