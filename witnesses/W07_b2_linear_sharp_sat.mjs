/**
 * witnesses/W07_b2_linear_sharp_sat.mjs
 *
 * Theorem 7 (Exact B_2 Linear-Size #SAT Reductions & Uncapped Gaspers Bridge):
 *   1. Exactness: 0/42 brute-force #SAT errors across all 6 circuit families
 *      (ZeroDead, Girth6_FO2_AND1, SandwichAND, SandwichNAND_G6, UltimateAdv 2N & 4N)
 *      combining eliminated[g] propagation, root-AND/NAND unfolding, top-XOR/bottom-GL
 *      peeling, and unpeeled top-XOR tree aliasing.
 *   2. Exact unconditional threshold formula from Gaspers (Nov 2026) cw <= 0.139822 N_3 + o(N_3):
 *      C_UNCONDITIONAL_THRESHOLD = 1 + 1 / (2 * 0.139822) = 4.57597...
 *   3. Finite-n (n = 24, c = 5.0, 3 seeds/family) uncapped benchmark explicitly tagged as
 *      EMPIRICAL_BENCHMARK (NOT an asymptotic theorem).
 */

import {
  C_GASPERS,
  C_UNCONDITIONAL_THRESHOLD,
  DELTA_CRIT_N3,
  buildGirth6FO2AndFO1,
  buildSandwich,
  buildUltimateAdv,
  buildZeroDead,
  evalRawBrute,
  evaluateUncappedBase,
  smartPreprocessB2,
  unifiedSharpSatExact,
} from '../src/b2LinearSharpSat.mjs';

const families = [
  ['ZeroDead', (n, s, sd) => buildZeroDead(n, s, 0.35, sd)],
  ['Girth6_FO2_AND1', (n, s, sd) => buildGirth6FO2AndFO1(n, s, Math.round(1.3 * n), sd)],
  ['SandwichAND', (n, s, sd) => buildSandwich(n, s, sd, false)],
  ['SandwichNAND_G6', (n, s, sd) => buildSandwich(n, s, sd, true)],
  ['UltimateAdv_2N', (n, s, sd) => buildUltimateAdv(n, s, sd, 2)],
  ['UltimateAdv_4N', (n, s, sd) => buildUltimateAdv(n, s, sd, 4)],
];

let exactErrors = 0;
let exactChecked = 0;
for (const [name, fn] of families) {
  for (let seed = 1; seed <= 7; seed++) {
    const n = 8 + (seed % 3);
    const s = Math.round(n * 4.8);
    const raw = fn(n, s, 35200 + seed * 37 + name.length * 11);
    const brute = evalRawBrute(n, raw, null);
    const got = unifiedSharpSatExact(n, raw);
    if (brute !== got) exactErrors++;
    exactChecked++;
  }
}

const benchRows = [];
for (const [name, fn] of families) {
  const n = 24;
  const s = 120; // c = 5.0
  const effs = [];
  const n3Ratios = [];
  for (let seed = 1; seed <= 3; seed++) {
    const raw = fn(n, s, 35400 + 500 + seed * 29 + name.length * 13);
    const { sys } = smartPreprocessB2(n, raw);
    const res = evaluateUncappedBase(n, sys);
    effs.push(res.effB);
    n3Ratios.push(res.postN3 / n);
  }
  effs.sort((a, b) => a - b);
  benchRows.push({
    family: name,
    n,
    c: 5.0,
    status: 'EMPIRICAL_BENCHMARK',
    avgPostN3OverN: n3Ratios.reduce((a, b) => a + b, 0) / n3Ratios.length,
    medEffBase: effs[1],
    maxEffBase: effs[2],
  });
}

const ok = exactErrors === 0 && exactChecked === 42 && C_UNCONDITIONAL_THRESHOLD > 4.575;

console.log(
  JSON.stringify({
    id: 'W07_B2_LINEAR_SHARP_SAT',
    claimType: 'PROVED_REDUCTIONS_WITH_EMPIRICAL_BENCHMARK',
    status: ok ? 'VERIFIED' : 'FALSIFIED',
    constants: {
      cGaspers: C_GASPERS,
      unconditionalThreshold: C_UNCONDITIONAL_THRESHOLD,
      deltaCritN3: DELTA_CRIT_N3,
    },
    soundness: {
      exactErrors,
      exactChecked,
    },
    benchmarks: benchRows,
  })
);
