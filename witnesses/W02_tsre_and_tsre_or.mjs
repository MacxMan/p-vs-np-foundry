/**
 * witnesses/W02_tsre_and_tsre_or.mjs
 *
 * Theorem 2 (Exactness of TSRE, TSRE-OR, and Cross-Domain Quadric-Portal):
 *   Highest-index pivot rule preserves strict DAG topological order across all remaining gates
 *   and substitutions; orthogonal-radical fixed-point RREF propagation (including exact
 *   upper-triangular quadratic term q(w)) never drops a contributing fiber.
 *   Cross-domain Quadric-Portal (adapted from the-lab seamCollapse.ts) is benchmarked head-to-head.
 */

import {
  bruteSharpSat,
  buildClique3K5,
  buildDenseXorExpander,
  buildDet3F2,
  buildMaj3Compose,
  compactCircuit,
} from '../src/circuits.mjs';
import { runQuadricPortalSharpSat } from '../src/quadricPortal.mjs';
import { runTsre } from '../src/tsre.mjs';

const configs = [
  [6, [6, 8, 9, 10], 8],
  [8, [8, 10, 11, 12], 8],
  [10, [10, 11, 12, 14], 6],
  [12, [12, 14, 15], 3],
];

const sweep = [];
let totalErrors = 0;

for (const [n, mList, seeds] of configs) {
  for (const mInt of mList) {
    let tsreNodes = 0;
    let orNodes = 0;
    let err = 0;
    for (let s = 0; s < seeds; s++) {
      const circ = buildDenseXorExpander(n, mInt, 7000 + 131 * n + 43 * mInt + 19 * s);
      const brute = bruteSharpSat(circ);
      const a = runTsre(circ, { enableCollapse: true, enableOR: false });
      const b = runTsre(circ, { enableCollapse: true, enableOR: true });
      if (a.sharpSat !== brute || b.sharpSat !== brute) {
        err++;
        totalErrors++;
      }
      tsreNodes += a.nodes;
      orNodes += b.nodes;
    }
    const twoN = 1 << n;
    sweep.push({
      n,
      mInt,
      alpha: Number((mInt / n).toFixed(4)),
      seeds,
      twoPowN: twoN,
      tsreAvgNodes: Number((tsreNodes / seeds).toFixed(1)),
      orAvgNodes: Number((orNodes / seeds).toFixed(1)),
      orRatioTo2n: Number(((orNodes / seeds) / twoN).toFixed(4)),
      orExp: Number((Math.log2(orNodes / seeds) / n).toFixed(4)),
      speedupVsTsre: Number((tsreNodes / orNodes).toFixed(2)),
      errors: err,
    });
  }
}

const structured = [];
for (const circ of [buildMaj3Compose(1), buildMaj3Compose(2), buildDet3F2(), buildClique3K5()]) {
  const brute = bruteSharpSat(circ);
  const cc = compactCircuit(circ);
  const a = runTsre(circ, { enableCollapse: true, enableOR: false });
  const b = runTsre(circ, { enableCollapse: true, enableOR: true });
  const exact = a.sharpSat === brute && b.sharpSat === brute;
  if (!exact) totalErrors++;
  structured.push({
    name: circ.name,
    n: circ.n,
    mInt: cc.mInt,
    twoPowN: 1 << circ.n,
    brute,
    got: b.sharpSat,
    exact,
    tsreNodes: a.nodes,
    orNodes: b.nodes,
    speedupVsTsre: Number((a.nodes / b.nodes).toFixed(2)),
    orRatioTo2n: Number((b.nodes / (1 << circ.n)).toFixed(4)),
  });
}

// Head-to-head shootout: Quadric-Portal vs TSRE vs TSRE-OR
const qpShootout = [];
const qpRandomSets = [
  [6, 6, 4],
  [8, 8, 4],
];
for (const [n, mInt, seeds] of qpRandomSets) {
  let qpCalls = 0;
  let tsreNodes = 0;
  let orNodes = 0;
  let err = 0;
  for (let s = 0; s < seeds; s++) {
    const circ = buildDenseXorExpander(n, mInt, 7000 + 131 * n + 43 * mInt + 19 * s);
    const brute = bruteSharpSat(circ);
    const a = runTsre(circ, { enableCollapse: true, enableOR: false });
    const b = runTsre(circ, { enableCollapse: true, enableOR: true });
    const qp = runQuadricPortalSharpSat(circ, 16384);
    if (a.sharpSat !== brute || b.sharpSat !== brute || qp.sharpSat !== brute) {
      err++;
      totalErrors++;
    }
    tsreNodes += a.nodes;
    orNodes += b.nodes;
    qpCalls += qp.calls;
  }
  qpShootout.push({
    label: `exp_${n}_${mInt}`,
    n,
    mInt,
    seeds,
    twoPowN: 1 << n,
    tsreAvgNodes: Number((tsreNodes / seeds).toFixed(1)),
    orAvgNodes: Number((orNodes / seeds).toFixed(1)),
    qpAvgCalls: Number((qpCalls / seeds).toFixed(1)),
    errors: err,
  });
}
for (const circ of [buildMaj3Compose(1), buildMaj3Compose(2), buildDet3F2()]) {
  const brute = bruteSharpSat(circ);
  const a = runTsre(circ, { enableCollapse: true, enableOR: false });
  const b = runTsre(circ, { enableCollapse: true, enableOR: true });
  const qp = runQuadricPortalSharpSat(circ, 16384);
  const exact = a.sharpSat === brute && b.sharpSat === brute && qp.sharpSat === brute;
  if (!exact) totalErrors++;
  qpShootout.push({
    label: circ.name,
    n: circ.n,
    twoPowN: 1 << circ.n,
    tsreAvgNodes: a.nodes,
    orAvgNodes: b.nodes,
    qpAvgCalls: qp.calls,
    errors: exact ? 0 : 1,
  });
}

console.log(
  JSON.stringify({
    id: 'W02_TSRE_AND_TSRE_OR',
    claimType: 'PROVED_ALGORITHM_WITH_EMPIRICAL_SCALING',
    status: totalErrors === 0 ? 'VERIFIED' : 'FALSIFIED',
    totalErrors,
    sweep,
    structured,
    quadricPortalShootout: qpShootout,
  })
);
