/**
 * witnesses/W08_exterior_hc4_and_mcsp.mjs
 *
 * Theorem 8 (Exact C_AND^{Bool}(HC_4) = 4, Exterior Invariants, MCSP[MC<=1] Decider,
 * & 4-AND MAJ_7 Algebraic-Immunity Refutation):
 *   1. PROVED_FINITE: C_AND^{Bool}(HC_4) = 4 (0/63 Lambda^5 divisors, 0/126 affine
 *      hyperplane drops to degree <= 3, explicit 4-AND circuit with 0/64 errors).
 *   2. Exact exterior invariants for HC_4, MAJ_7, Perm_3, HC_5 (all divDim === 0).
 *   3. PROVED: Exact O(N log N + k^4) MCSP[MC <= 1] algebraic decider (0 errors on all
 *      65,536 k=4 truth tables and exact S_1^(5) of size 9,984).
 *   4. REFUTED: AI(f) and RDim(d1, d2) as superlinear C_AND bounds (4-AND MAJ_7 maxes
 *      out AI = 4, RDim(3,3) = 0; balanced n=7 null matches).
 */

import {
  auditMaj7AiRefutation,
  exteriorRanks,
  homTop,
  proveHc4BoolMcExact4,
  ttHC4,
  ttHC5,
  ttMAJ7,
  ttPerm3,
  verifyMcspMcLe1Decider,
} from '../src/exteriorHcAndMcsp.mjs';

const hc4Proof = proveHc4BoolMcExact4();
const exteriorSummary = [ttHC4(), ttMAJ7(), ttPerm3(), ttHC5()].map((obj) => {
  const { d, monos } = homTop(obj.tt, obj.n);
  const er = exteriorRanks(obj.n, monos, d);
  return {
    name: obj.name,
    n: obj.n,
    degree: d,
    monomials: monos.length,
    parityMatchesOr: obj.parityMatchesOr ?? null,
    ...er,
  };
});
const mcspCheck = verifyMcspMcLe1Decider();
const maj7AiRefutation = auditMaj7AiRefutation();

const allDivDimZero = exteriorSummary.every((r) => r.divDim === 0);
const ok = hc4Proof.proved && allDivDimZero && mcspCheck.ok && maj7AiRefutation.refuted;

console.log(
  JSON.stringify({
    id: 'W08_EXTERIOR_HC4_AND_MCSP',
    claimType: 'PROVED_FINITE_AND_REFUTATION_AUDIT',
    status: ok ? 'VERIFIED' : 'FALSIFIED',
    hc4Proof,
    exteriorSummary,
    mcspCheck,
    maj7AiRefutation,
  })
);
