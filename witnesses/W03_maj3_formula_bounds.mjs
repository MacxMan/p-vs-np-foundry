/**
 * witnesses/W03_maj3_formula_bounds.mjs
 *
 * Theorem 3 (Verified 2241/140 Dual, Exact covPair(a,b) for a+b<=9,
 *            Zero-Import cov2(12,9)<=48 & MAJ_3^{o3} >= 60,
 *            Exact 3-Block Convolution 12,754,584 === 8*N_3,
 *            Refuted Legacy Tensor Claim, and Rescued MAJ_3^{o3} >= 67 / L_1=34 -> 68).
 */

import {
  auditLegacyTensorRefutation,
  buildMaj3O2Core,
  cov2Tightened,
  cov2ZeroImport,
  evalMaj3O3WithDual,
  verifyC70DualOn81x81,
  verifyMaj3DistanceConvolution,
  verifyUnprunedCovPair,
} from '../src/maj3Formula.mjs';

const { u2 } = buildMaj3O2Core();
const expectedU2 = [0, 0, 0, 0, 3, 9, 27, 27, 45, 81];
const u2Exact = u2.length === expectedU2.length && u2.every((v, i) => v === expectedU2[i]);

const c70DualAudit = verifyC70DualOn81x81();
const cp = verifyUnprunedCovPair();
const covPairExact =
  cp.covPair_3_3 === 4 &&
  cp.covPair_4_3 === 4 &&
  cp.covPair_4_4 === 4 &&
  cp.covPair_5_3 === 6 &&
  cp.covPair_5_4 === 6 &&
  cp.covPair_6_3 === 6 &&
  cp.cov2_10_8_analytical === 36 &&
  cp.cov2_11_9_p443 === 36 &&
  cp.cov2_12_9_zeroImport === 48;

const distanceConv = verifyMaj3DistanceConvolution();
const legacyRefutation = auditLegacyTensorRefutation();

const Q3 = 199290n;
const rFlatNum = 64n * Q3 * (Q3 + 1n) + 15n;
const rFlatDen = Q3 * (Q3 + 1n);

const zeroImportR3_64 = evalMaj3O3WithDual(64n, 1n, u2, cov2ZeroImport, cp, 34);
const zeroImportFlatR3 = evalMaj3O3WithDual(rFlatNum, rFlatDen, u2, cov2ZeroImport, cp, 34);

const rescuedPlainR3_64 = evalMaj3O3WithDual(64n, 1n, u2, cov2Tightened, cp, 34);
const rescuedFlatR3 = evalMaj3O3WithDual(rFlatNum, rFlatDen, u2, cov2Tightened, cp, 34);

const ok =
  u2Exact &&
  c70DualAudit.exactMatch2241_140 &&
  covPairExact &&
  distanceConv.exact8N3Match &&
  legacyRefutation.refuted &&
  zeroImportR3_64.minTotalAcrossL1_8to33 >= 60 &&
  zeroImportFlatR3.minTotalAcrossL1_8to33 >= 60 &&
  rescuedPlainR3_64.minTotalAcrossL1_8to33 >= 67 &&
  rescuedFlatR3.minTotalAcrossL1_8to33 >= 67 &&
  rescuedFlatR3.at34.total >= 68;

console.log(
  JSON.stringify({
    id: 'W03_MAJ3_FORMULA_BOUNDS',
    claimType: 'PROVED_BOUND_WITH_BUG_RESCUE',
    status: ok ? 'VERIFIED' : 'FALSIFIED',
    u2Exact,
    u2,
    c70DualAudit,
    covPairAudit: cp,
    covPairExact,
    distanceConv,
    legacyRefutation,
    zeroImportFromCovPairs: {
      note: 'Uses ONLY freshly computed u2, covPair(a,b) for a+b<=9, verified 2241/140 dual, and R_3 = 64 / R_3_flat.',
      r3_64: zeroImportR3_64,
      r3_flat: zeroImportFlatR3,
    },
    rescuedWithSmallLeafTable: {
      note: 'Combines proved R_3 = 64 / R_3_flat, zero-import cov2(12,9)<=48, and v1 C87/C90 small-leaf cov2(4..11) caps.',
      r3_64: rescuedPlainR3_64,
      r3_flat: rescuedFlatR3,
    },
  })
);
