/**
 * witnesses/W05_mc_ph_and_det3.mjs
 *
 * Theorem 5 (Fan-Out-Immune MC_PH+(f) & Unconditional MC(DET_3(F2)) >= 5):
 *   1. Proved parallel-hyperplane induction + exact cubic-factorization base case achieves
 *      0/2,048 violations and 2,048/2,048 exact match on all 4-var cosets (28 beat deg-1).
 *   2. Strictly beats deg-1 on GF32_X7_B0 (deg 3 -> MC >= 3) and T_3^6 (deg 4 -> MC >= 4).
 *   3. On DET_3(F2) (n=9, deg=3, flattenRank=9, maxHalfRank=2):
 *      - 1-step across ALL 511 non-zero hyperplanes: both sides have MC >= 3 => MC >= 4.
 *      - 2-step across ALL 511 x 255 hyperplanes: at least one side has MC >= 4 => MC >= 5
 *        UNCONDITIONALLY for ALL arbitrary fan-out B_2 DAGs (beats deg - 1 = 2 by +3!).
 */

import { pop32 } from '../src/bits.mjs';
import { buildDet3F2, evalCircuit } from '../src/circuits.mjs';
import {
  anfOf,
  buildFourVarMcDichotomy,
  mcPhPlusExact,
  proveDet3McLowerBound,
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

const det3Circ = buildDet3F2();
const det3TT = new Uint8Array(512);
for (let x = 0; x < 512; x++) det3TT[x] = evalCircuit(det3Circ, x);
const det3Proof = proveDet3McLowerBound(det3TT);

const ok =
  violations === 0 &&
  exactMatches === 2048 &&
  benchmarks.find((b) => b.name === 'GF32_X7_B0').mcPhPlus >= 3 &&
  benchmarks.find((b) => b.name === 'T_3^6').mcPhPlus >= 4 &&
  det3Proof.oneStep.bothSidesGe3 === 511 &&
  det3Proof.oneStep.unconditionalMcLowerBound >= 4 &&
  det3Proof.twoStep.oneSideGe4 === 511 &&
  det3Proof.twoStep.neitherGe4 === 0 &&
  det3Proof.twoStep.unconditionalMcLowerBound >= 5;

console.log(
  JSON.stringify({
    id: 'W05_MC_PH_AND_DET3',
    claimType: 'PROVED_UNCONDITIONAL_LOWER_BOUND',
    status: ok ? 'VERIFIED' : 'FALSIFIED',
    fourVarAudit: { violations, exactMatches, beatsDeg, totalCosets: 2048 },
    benchmarks,
    det3Proof,
  })
);
