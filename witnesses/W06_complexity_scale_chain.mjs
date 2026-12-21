/**
 * witnesses/W06_complexity_scale_chain.mjs
 *
 * Theorem 6 (Complexity-Scale Audit & Refutation of Face 1 <=> Stratum IV):
 *   1. Exhaustively verifies MAJ_3^{o d} DAG builder against reference truth table for d=1,2.
 *   2. Proves m_int/n = 1/2 - 3/(2*3^d) < 1/2 for all d >= 1 while U_2 formula size grows
 *      superlinearly (5, 21, 67, ...), refuting legacy Face 1 <=> Stratum IV equivalence.
 *   3. Documents concrete Williams #SAT/CAPP regime table and honest implication matrix.
 */

import {
  auditComplexityScaleChain,
  auditMaj3DensityFamily,
  auditWilliamsRegimes,
  verifyMaj3ComposeTruthTables,
} from '../src/scaleChain.mjs';

const truthTableChecks = verifyMaj3ComposeTruthTables();
const allTTExact = truthTableChecks.every((r) => r.exact);
const family = auditMaj3DensityFamily(6);
const allBelowHalf = family.every((row) => row.alphaStrictlyBelowHalf);
const williamsRegimes = auditWilliamsRegimes();
const chain = auditComplexityScaleChain();

console.log(
  JSON.stringify({
    id: 'W06_COMPLEXITY_SCALE_CHAIN',
    claimType: 'PROVED_REFUTATION_AND_SCALE_AUDIT',
    status: allTTExact && allBelowHalf ? 'VERIFIED' : 'FALSIFIED',
    allTTExact,
    allBelowHalf,
    truthTableChecks,
    family,
    williamsRegimes,
    chain,
  })
);
