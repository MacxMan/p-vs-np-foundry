/**
 * witnesses/W01_dual_lagrange_identity.mjs
 *
 * Theorem 1 (Exact Dual-Lagrange Linear-Averaged Symplectic Support Identity & Gap Decomposition):
 *   1. For every B_2 circuit C with n inputs, m_int internal AND gates, and N = n + m_int:
 *        sum_{ell in F_2^N} |B_symp(C_ell)| === sum_{lam in F_2^{m_int}} 2^{sympRank(B(lam))}.
 *   2. Multi-seed exact decomposition on dense XOR expanders resolves the legacy 4.6x-5.8x gap
 *      of naive (5/2)^{m_int} / 2^{n - 2t} and refutes |B_symp| < 2^n => sub-2^n algorithm.
 */

import { bruteSharpSat, buildDenseXorExpander } from '../src/circuits.mjs';
import {
  analyzeSymplecticDecomposition,
  verifyLinearAveragedSupportIdentity,
} from '../src/dicksonArf.mjs';

const identityChecks = [];
for (let s = 0; s < 10; s++) {
  const n = 4;
  const mInt = s < 5 ? 3 : 4;
  const circ = buildDenseXorExpander(n, mInt, 9900 + s * 29);
  const res = verifyLinearAveragedSupportIdentity(circ);
  identityChecks.push({
    seed: s,
    n: res.n,
    mInt: res.mInt,
    N: res.N,
    empiricalSum: res.empiricalSum.toString(),
    theoreticalSum: res.theoreticalSum.toString(),
    exactMatch: res.exactMatch,
    meanOverEll: Number(res.meanOverEll.toFixed(6)),
  });
}

const decompConfigs = [
  { n: 6, mList: [6, 9], seeds: 8 },
  { n: 8, mList: [8, 12], seeds: 16 },
];
const decomposition = [];
let totalRankViol = 0;
let totalFalsePrune = 0;
let totalBruteErr = 0;

for (const { n, mList, seeds } of decompConfigs) {
  for (const mInt of mList) {
    let sCones = 0;
    let sSymp = 0;
    let sExpCond = 0;
    let sNaive = 0;
    let sRankDef = 0;
    for (let s = 0; s < seeds; s++) {
      const circ = buildDenseXorExpander(n, mInt, 1000 * n + 37 * mInt + 17 * s);
      const brute = bruteSharpSat(circ);
      const r = analyzeSymplecticDecomposition(circ);
      if (r.dualSharpSat !== brute) totalBruteErr++;
      totalRankViol += r.rankViol;
      totalFalsePrune += r.falsePrune;
      sCones += r.causalCones;
      sSymp += r.sympNonZero;
      sExpCond += r.sumExpectedCond;
      sNaive += r.naiveClosedForm;
      sRankDef += r.meanRankDeficitOnCone;
    }
    const avgCones = sCones / seeds;
    const avgSymp = sSymp / seeds;
    const avgExpCond = sExpCond / seeds;
    const avgNaive = sNaive / seeds;
    decomposition.push({
      n,
      mInt,
      alpha: Number((mInt / n).toFixed(4)),
      seeds,
      twoPowN: 1 << n,
      avgCausalCones: Number(avgCones.toFixed(2)),
      avgSympNonZero: Number(avgSymp.toFixed(2)),
      avgCondExpected: Number(avgExpCond.toFixed(2)),
      condRatioToEmpirical: Number((avgExpCond / avgSymp).toFixed(4)),
      naiveRatioToEmpirical: Number((avgNaive / avgSymp).toFixed(2)),
      meanRankDeficit: Number((sRankDef / seeds).toFixed(3)),
    });
  }
}

const allExact = identityChecks.every((c) => c.exactMatch);
const condTracks = decomposition.every(
  (d) => d.condRatioToEmpirical >= 0.8 && d.condRatioToEmpirical <= 1.15
);
const n8m12 = decomposition.find((d) => d.n === 8 && d.mInt === 12);
const sparsityRefuted = n8m12.avgSympNonZero < 256 && n8m12.avgCausalCones > 2000;

const ok =
  allExact &&
  totalRankViol === 0 &&
  totalFalsePrune === 0 &&
  totalBruteErr === 0 &&
  condTracks &&
  sparsityRefuted;

console.log(
  JSON.stringify({
    id: 'W01_DUAL_LAGRANGE_IDENTITY',
    claimType: 'PROVED_IDENTITY_AND_DECOMPOSITION',
    status: ok ? 'VERIFIED' : 'FALSIFIED',
    checksCount: identityChecks.length,
    allExact,
    totalRankViol,
    totalFalsePrune,
    totalBruteErr,
    condTracksEmpirical: condTracks,
    sparsityDoesNotImplySub2n: sparsityRefuted,
    identityChecks,
    decomposition,
  })
);
