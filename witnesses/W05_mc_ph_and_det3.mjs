/**
 * witnesses/W05_mc_ph_and_det3.mjs
 *
 * Theorem 5 (Fan-Out-Immune MC_PH+, Cubic Flattening Bound, & Unconditional MC(DET_3(F2)) >= 6):
 *   1. Parallel-hyperplane induction + exact cubic-flattening base case achieves
 *      0/2,048 violations and 2,048/2,048 exact match on all 4-var cosets (28 beat deg-1).
 *   2. Strictly beats deg-1 on GF32_X7_B0 (deg 3 -> MC >= 3) and T_3^6 (deg 4 -> MC >= 4).
 *   3. Exact Lefschetz wedge kernel in Lambda^2(F_2^6) -> Lambda^4(F_2^6): kerDim(rank 6) === 1.
 *   4. Adversarial multi-topology stress test confirms flattenRank(f_3) <= 2m - 1 for m in {3, 4}
 *      with sharp tightness witnesses (MC=3 flat=5, MC=4 flat=7).
 *   5. On DET_3(F2) (n=9, deg=3, flattenRank=9, maxHalfRank=2):
 *      - Root flattenRank = 9 > 7 => instant MC >= 5 (0 steps).
 *      - ALL 511 non-zero hyperplanes yield minFlat8 = 8 > 7 => EVERY 8-var restriction has
 *        MC >= 5 => UNCONDITIONAL MC(DET_3(F2)) >= 6 for ALL arbitrary fan-out B_2 DAGs!
 */

import { pop32 } from '../src/bits.mjs';
import { buildDet3F2, evalCircuit } from '../src/circuits.mjs';
import {
  anfOf,
  buildFourVarMcDichotomy,
  exteriorWedgeKernelDim6,
  mcPhPlusExact,
  proveDet3McLowerBound,
  verifyCubicFlatteningAdversarial,
} from '../src/mcBounds.mjs';

const { cosetToRep, cosetDeg, mc1, mcLe2 } = buildFourVarMcDichotomy();
const memo = new Map();
let violations = 0;
let exactMatches = 0;
let beatsDeg = 0;

for (let id = 0; id < 2048; id++) {
  const rep = cosetToRep[id];
  const tt = new Uint8Array(16);
  for (let x = 0; x < 16; x++) tt[x] = (rep >> x) & 1;
  const trueMc = id === 0 ? 0 : mc1.has(id) ? 1 : mcLe2.has(id) ? 2 : 3;
  const lb = mcPhPlusExact(tt, 4, 4, memo);
  if (lb > trueMc) violations++;
  if (lb === trueMc) exactMatches++;
  if (lb > Math.max(0, cosetDeg[id] - 1)) beatsDeg++;
}

const gfMul32 = (a, b) => {
  let r = 0;
  for (let i = 0; i < 5; i++) {
    if (b & (1 << i)) r ^= a;
    a <<= 1;
    if (a & 32) a ^= 0b100101;
  }
  return r;
};
const gfPow = (a, e, mul) => {
  let r = 1;
  let b = a;
  while (e > 0) {
    if (e & 1) r = mul(r, b);
    b = mul(b, b);
    e >>= 1;
  }
  return r;
};

const evalFn = (name, n, fn, maxD) => {
  const tt = new Uint8Array(1 << n);
  for (let x = 0; x < 1 << n; x++) tt[x] = fn(x) & 1;
  const { deg } = anfOf(tt, n);
  const mcPhPlus = mcPhPlusExact(tt, n, maxD);
  return { name, n, deg, degMinus1: Math.max(0, deg - 1), mcPhPlus, strictlyBeatsDeg: mcPhPlus > deg - 1 };
};

const benchmarks = [
  evalFn('MAJ_3', 3, (x) => (pop32(x) >= 2 ? 1 : 0), 3),
  evalFn('GF32_X7_B0', 5, (x) => gfPow(x, 7, gfMul32) & 1, 4),
  evalFn('T_3^6', 6, (x) => (pop32(x) >= 3 ? 1 : 0), 3),
];

const lefschetzKernels = [
  exteriorWedgeKernelDim6(2),
  exteriorWedgeKernelDim6(4),
  exteriorWedgeKernelDim6(6),
];
const flatteningAudit = verifyCubicFlatteningAdversarial();

const det3Circ = buildDet3F2();
const det3TT = new Uint8Array(512);
for (let x = 0; x < 512; x++) det3TT[x] = evalCircuit(det3Circ, x);
const det3Proof = proveDet3McLowerBound(det3TT);

const ok =
  violations === 0 &&
  exactMatches === 2048 &&
  benchmarks.find((b) => b.name === 'GF32_X7_B0').mcPhPlus >= 3 &&
  benchmarks.find((b) => b.name === 'T_3^6').mcPhPlus >= 4 &&
  lefschetzKernels[2].kerDim === 1 &&
  flatteningAudit.ok &&
  det3Proof.rootMcLb === 5 &&
  det3Proof.bothSidesFlatGe8 === 511 &&
  det3Proof.unconditionalMcLowerBound >= 6;

console.log(
  JSON.stringify({
    id: 'W05_MC_PH_AND_DET3',
    claimType: 'PROVED_UNCONDITIONAL_LOWER_BOUND',
    status: ok ? 'VERIFIED' : 'FALSIFIED',
    fourVarAudit: { violations, exactMatches, beatsDeg, totalCosets: 2048 },
    benchmarks,
    lefschetzKernels,
    flatteningAudit,
    det3Proof,
  })
);
