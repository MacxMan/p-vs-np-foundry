/**
 * witnesses/W09_clifford_identities_and_refutations.mjs
 *
 * Theorem 9 (Real-Clifford Bent-Walsh Identities, Exact |CS>^{\otimes 2} Rank-3
 * Decomposition, Stabilizer-Extent Ceiling, and Deterministic Refutation Audits):
 *   1. PROVED: Exact 8-term CCZ identity (0 errors) & k-star bent-Walsh Real-Clifford
 *      identity for k=1..4 (0 integer errors, 0 z_i z_j cross-terms).
 *   2. PROVED: Exact 3-stabilizer-state decomposition of |CS>^{\otimes 2} (maxErr < 1e-15).
 *   3. PROVED: Single-copy Gidney stabilizer-extent universal ceiling 1.2047 n.
 *   4. OPEN (DFT-aliasing correction): Direct non-aliased evaluation of HC_4 Z_C(z)
 *      (degree 5 in z) has NO real root in (0, 1) under either Zero or Walsh mode.
 *   5. REFUTED: Balanced-cut F_2 rank past m = N (saturates to balanced null on N = 8).
 */

import {
  auditBarvinokHc4Direct,
  auditStabilizerExtentCeiling,
  auditTruthTableSaturationRefutation,
  verifyCcz8TermIdentity,
  verifyCs2Rank3Exact,
  verifyKStarRealClifford,
} from '../src/cliffordExtent.mjs';

const ccz8 = verifyCcz8TermIdentity();
const kStar = verifyKStarRealClifford(4);
const cs2Rank3 = verifyCs2Rank3Exact();
const extentCeiling = auditStabilizerExtentCeiling();
const barvinokAudit = auditBarvinokHc4Direct();
const cutRankSaturation = auditTruthTableSaturationRefutation();

const ok =
  ccz8.ok &&
  kStar.ok &&
  cs2Rank3.ok &&
  extentCeiling.ok &&
  barvinokAudit.ok &&
  cutRankSaturation.refuted;

console.log(
  JSON.stringify({
    id: 'W09_CLIFFORD_IDENTITIES_AND_REFUTATIONS',
    claimType: 'PROVED_IDENTITIES_AND_REFUTATION_AUDIT',
    status: ok ? 'VERIFIED' : 'FALSIFIED',
    ccz8,
    kStar,
    cs2Rank3,
    extentCeiling,
    barvinokAudit,
    cutRankSaturation,
  })
);
