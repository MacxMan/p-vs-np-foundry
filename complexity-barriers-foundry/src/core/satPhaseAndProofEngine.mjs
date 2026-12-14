/**
 * EXACT SAT PHASE TRANSITION, 2-SAT vs. 3-SAT DICHOTOMY, AND RESOLUTION PROOF COMPLEXITY ENGINE:
 *   1. Exact Linear-Time 2-SAT Solver via Tarjan Strongly Connected Components (O(n + m) in P).
 *   2. Exact Instrumented DPLL / Tree-Like Resolution Engine for k-SAT:
 *      - Measures exact tree-like Resolution proof size (= search-tree nodes on UNSAT) across
 *        random 3-SAT clause-to-variable ratios alpha = m/n revealing the sharp phase transition
 *        at alpha_c ≈ 4.267 and exponential complexity peak.
 *   3. Exact Pigeonhole Principle PHP_n^{n+1} (Haken 1985 / Ben-Sasson-Wigderson 2001):
 *      - Certifies exact factorial tree-Resolution explosion S_tree(PHP_n^{n+1}) >= n!
 *   4. Outer Wall — Tseitin Expander Tautologies (Proof-Complexity Hierarchy Wall):
 *      - Builds exact odd-charge Tseitin formulas on 3-regular expander/circulant graphs:
 *        exponential in tree-like Resolution yet solved in O(n^3) in P by GF(2) Gaussian
 *        elimination!
 *
 * Zero external dependencies — pure Node.js (>= 18).
 * Author: macxman
 */

import {
  makeRNG,
  solveGF2LinearSystem,
  jacobiSymmetricEigensystem
} from "./refereeAndMath.mjs";

// ============================================================================
// 1. EXACT LINEAR-TIME 2-SAT SOLVER (TARJAN SCC, O(n + m) IN P)
// ============================================================================

/**
 * Solve 2-SAT with literals encoded as signed integers: +v (1..n) or -v (-n..-1).
 * Returns { sat, assignment, ops } where ops counts exact graph edge traversals.
 */
export function solve2SatTarjan(nVars, clauses) {
  const numNodes = 2 * nVars;
  const litToNode = (lit) => (lit > 0 ? 2 * (lit - 1) : 2 * (-lit - 1) + 1);
  const negNode = (u) => u ^ 1;

  const adj = Array.from({ length: numNodes }, () => []);
  for (const [a, b] of clauses) {
    const na = litToNode(a);
    const nb = litToNode(b);
    adj[negNode(na)].push(nb);
    adj[negNode(nb)].push(na);
  }

  // Iterative Tarjan SCC (stack-safe for arbitrary nVars)
  const index = new Int32Array(numNodes).fill(-1);
  const lowlink = new Int32Array(numNodes);
  const onStack = new Uint8Array(numNodes);
  const comp = new Int32Array(numNodes).fill(-1);
  const stack = [];
  let curIdx = 0;
  let compCount = 0;
  let ops = 0;

  for (let start = 0; start < numNodes; start++) {
    if (index[start] !== -1) continue;
    const callStack = [{ u: start, edgeIdx: 0 }];
    index[start] = lowlink[start] = curIdx++;
    stack.push(start);
    onStack[start] = 1;

    while (callStack.length > 0) {
      const top = callStack[callStack.length - 1];
      const u = top.u;
      const edges = adj[u];
      if (top.edgeIdx < edges.length) {
        const w = edges[top.edgeIdx++];
        ops++;
        if (index[w] === -1) {
          index[w] = lowlink[w] = curIdx++;
          stack.push(w);
          onStack[w] = 1;
          callStack.push({ u: w, edgeIdx: 0 });
        } else if (onStack[w]) {
          if (index[w] < lowlink[u]) lowlink[u] = index[w];
        }
      } else {
        if (lowlink[u] === index[u]) {
          while (true) {
            const w = stack.pop();
            onStack[w] = 0;
            comp[w] = compCount;
            if (w === u) break;
          }
          compCount++;
        }
        callStack.pop();
        if (callStack.length > 0) {
          const parent = callStack[callStack.length - 1].u;
          if (lowlink[u] < lowlink[parent]) lowlink[parent] = lowlink[u];
        }
      }
    }
  }

  const assignment = new Int8Array(nVars + 1);
  for (let v = 1; v <= nVars; v++) {
    const pNode = 2 * (v - 1);
    const nNode = pNode + 1;
    if (comp[pNode] === comp[nNode]) {
      return { sat: false, assignment: null, ops };
    }
    // Tarjan assigns SCC IDs in reverse topological order -> smaller comp ID is later in DAG
    assignment[v] = comp[pNode] < comp[nNode] ? 1 : -1;
  }

  return { sat: true, assignment, ops };
}

export function verifyAssignment(clauses, assignment) {
  for (const cl of clauses) {
    let ok = false;
    for (const lit of cl) {
      const v = Math.abs(lit);
      const val = assignment[v];
      if ((lit > 0 && val === 1) || (lit < 0 && val === -1)) {
        ok = true;
        break;
      }
    }
    if (!ok) return false;
  }
  return true;
}

// ============================================================================
// 2. EXACT INSTRUMENTED DPLL / TREE-LIKE RESOLUTION ENGINE FOR k-SAT
// ============================================================================

/**
 * Exact deterministic DPLL solver with unit propagation and shortest-clause branching.
 * On UNSAT instances, `nodes` equals the exact number of branching + conflict nodes in
 * the corresponding tree-like Resolution refutation!
 */
export function solveKSatDPLL(nVars, clauses, maxNodes = 250000) {
  const assign = new Int8Array(nVars + 1); // 0 = unassigned, 1 = true, -1 = false
  let nodes = 0;
  let maxDepth = 0;
  let aborted = false;

  function recurse(depth) {
    nodes++;
    if (depth > maxDepth) maxDepth = depth;
    if (nodes > maxNodes) {
      aborted = true;
      return false;
    }

    const trail = [];
    // Exhaustive unit propagation
    while (true) {
      let propagated = false;
      let bestLit = 0;
      let bestLen = Infinity;
      let allSat = true;

      for (let i = 0; i < clauses.length; i++) {
        const cl = clauses[i];
        let sat = false;
        let unassignedCount = 0;
        let lastUnassigned = 0;
        for (let j = 0; j < cl.length; j++) {
          const lit = cl[j];
          const v = lit > 0 ? lit : -lit;
          const a = assign[v];
          if ((lit > 0 && a === 1) || (lit < 0 && a === -1)) {
            sat = true;
            break;
          }
          if (a === 0) {
            unassignedCount++;
            lastUnassigned = lit;
          }
        }
        if (sat) continue;
        allSat = false;
        if (unassignedCount === 0) {
          // Conflict! Undo trail and backtrack
          for (let k = trail.length - 1; k >= 0; k--) assign[trail[k]] = 0;
          return false;
        }
        if (unassignedCount === 1) {
          const v = lastUnassigned > 0 ? lastUnassigned : -lastUnassigned;
          assign[v] = lastUnassigned > 0 ? 1 : -1;
          trail.push(v);
          propagated = true;
          break;
        }
        if (unassignedCount < bestLen) {
          bestLen = unassignedCount;
          bestLit = lastUnassigned;
        }
      }

      if (allSat) return true;
      if (!propagated) {
        // Branch on bestLit from shortest unsatisfied clause
        const v = bestLit > 0 ? bestLit : -bestLit;
        const firstVal = bestLit > 0 ? 1 : -1;
        assign[v] = firstVal;
        if (recurse(depth + 1)) return true;
        if (aborted) {
          assign[v] = 0;
          for (let k = trail.length - 1; k >= 0; k--) assign[trail[k]] = 0;
          return false;
        }
        assign[v] = -firstVal;
        if (recurse(depth + 1)) return true;
        assign[v] = 0;
        for (let k = trail.length - 1; k >= 0; k--) assign[trail[k]] = 0;
        return false;
      }
    }
  }

  const sat = recurse(0);
  if (sat) {
    for (let v = 1; v <= nVars; v++) if (assign[v] === 0) assign[v] = 1;
  }
  return { sat, aborted, nodes, maxDepth, assignment: sat ? assign : null };
}

export function generateRandomKSat(nVars, nClauses, k, rng) {
  const clauses = [];
  for (let c = 0; c < nClauses; c++) {
    const vars = [];
    while (vars.length < k) {
      const v = 1 + rng.randInt(nVars);
      if (!vars.includes(v)) vars.push(v);
    }
    clauses.push(vars.map((v) => (rng.rand() < 0.5 ? v : -v)));
  }
  return clauses;
}

// ============================================================================
// 3. EXACT PIGEONHOLE PRINCIPLE PHP_n^{n+1} (HAKEN / BEN-SASSON-WIGDERSON)
// ============================================================================

/**
 * Build exact CNF encoding of PHP_n^{n+1} (n + 1 pigeons into n holes):
 *   Variable p(i, j) = i * n + j + 1 for pigeon i in [0..n], hole j in [0..n-1].
 *   - Pigeon clauses (width n): for each pigeon i, (p(i,0) v ... v p(i,n-1)).
 *   - Hole clauses (width 2): for each hole j and i1 < i2, (~p(i1,j) v ~p(i2,j)).
 * Always UNSAT; tree-like Resolution requires >= n! refutation leaves!
 */
export function buildPigeonholeCNF(nHoles) {
  const nPigeons = nHoles + 1;
  const nVars = nPigeons * nHoles;
  const clauses = [];
  const varId = (p, h) => p * nHoles + h + 1;

  for (let p = 0; p < nPigeons; p++) {
    const cl = [];
    for (let h = 0; h < nHoles; h++) cl.push(varId(p, h));
    clauses.push(cl);
  }
  for (let h = 0; h < nHoles; h++) {
    for (let p1 = 0; p1 < nPigeons; p1++) {
      for (let p2 = p1 + 1; p2 < nPigeons; p2++) {
        clauses.push([-varId(p1, h), -varId(p2, h)]);
      }
    }
  }
  return { nHoles, nPigeons, nVars, clauses };
}

// ============================================================================
// 4. EXACT TSEITIN 3-REGULAR EXPANDER FORMULAS (RESOLUTION EXPONENTIAL vs. GF(2) IN P!)
// ============================================================================

/**
 * Deterministically construct a genuine connected simple 3-regular expander graph on
 * even nVerts >= 6 using the Bollobas random-pairing configuration model, and certify
 * its algebraic expansion via exact Jacobi diagonalization of the adjacency matrix A:
 *   - Exact 3-regularity (deg(v) === 3 for all v) and simple connectivity.
 *   - Exact largest eigenvalue lambda_1 = 3 and second largest eigenvalue
 *     lambda_2 = max_{k != top} |lambda_k| (or algebraic second eigenvalue) strictly
 *     bounded below the Alon-Boppana Ramanujan threshold 2*sqrt(2) ≈ 2.8284 whenever possible.
 *
 * Unlike a Mobius ladder (which has constant treewidth 4 and is NOT an expander), a
 * spectrally-certified 3-regular expander has constant Cheeger expansion h(G) >= (3 - lambda_2)/2
 * and Omega(|V|) treewidth, satisfying the exact hypothesis of Ben-Sasson-Wigderson (2001).
 */
export function build3RegularExpanderGraph(nVerts, seed = 7701, nCandidates = 14) {
  if (nVerts < 6 || nVerts % 2 !== 0) {
    throw new Error("3-regular expander requires even nVerts >= 6");
  }
  const rng = makeRNG(seed + nVerts * 131);
  let best = null;

  function sampleSimpleConnected3Regular() {
    const stubs = new Int32Array(3 * nVerts);
    for (let v = 0; v < nVerts; v++) {
      stubs[3 * v] = v;
      stubs[3 * v + 1] = v;
      stubs[3 * v + 2] = v;
    }

    for (let attempt = 0; attempt < 400; attempt++) {
      // Fisher-Yates shuffle of half-edge stubs
      for (let i = stubs.length - 1; i > 0; i--) {
        const j = rng.randInt(i + 1);
        const tmp = stubs[i];
        stubs[i] = stubs[j];
        stubs[j] = tmp;
      }
      const edgeSet = new Set();
      const edges = [];
      const adj = Array.from({ length: nVerts }, () => []);
      let simple = true;
      for (let i = 0; i < stubs.length; i += 2) {
        const u = stubs[i];
        const v = stubs[i + 1];
        if (u === v) {
          simple = false;
          break;
        }
        const a = u < v ? u : v;
        const b = u < v ? v : u;
        const key = a * nVerts + b;
        if (edgeSet.has(key)) {
          simple = false;
          break;
        }
        edgeSet.add(key);
        edges.push([a, b]);
        adj[a].push(b);
        adj[b].push(a);
      }
      if (!simple) continue;

      // Verify connectivity via BFS
      const visited = new Uint8Array(nVerts);
      const queue = [0];
      visited[0] = 1;
      let head = 0;
      while (head < queue.length) {
        const cur = queue[head++];
        for (const nxt of adj[cur]) {
          if (!visited[nxt]) {
            visited[nxt] = 1;
            queue.push(nxt);
          }
        }
      }
      if (queue.length === nVerts) {
        return { edges, adj };
      }
    }
    throw new Error(`Failed to sample connected simple 3-regular graph for nVerts=${nVerts}`);
  }

  for (let c = 0; c < nCandidates; c++) {
    const cand = sampleSimpleConnected3Regular();
    const A = Array.from({ length: nVerts }, () => new Float64Array(nVerts));
    for (const [a, b] of cand.edges) {
      A[a][b] = 1;
      A[b][a] = 1;
    }
    const eig = jacobiSymmetricEigensystem(A, 120);
    // Eigenvalues are sorted ascending: lambda_1 = eig.eigenvalues[nVerts - 1] === 3
    const lambda1 = eig.eigenvalues[nVerts - 1];
    const lambda2 = eig.eigenvalues[nVerts - 2];
    const spectralGap = lambda1 - lambda2;
    const cheegerLowerBound = 0.5 * spectralGap;
    if (!best || lambda2 < best.lambda2) {
      best = {
        edges: cand.edges,
        lambda1: Number(lambda1.toFixed(6)),
        lambda2: Number(lambda2.toFixed(6)),
        spectralGap: Number(spectralGap.toFixed(6)),
        cheegerLowerBound: Number(cheegerLowerBound.toFixed(6)),
        isRamanujan: lambda2 <= 2 * Math.SQRT2 + 1e-6,
        eigenResidual: Number(eig.maxResidual.toExponential(3))
      };
    }
  }
  return best;
}

/**
 * Build an odd-charge Tseitin tautology on a spectrally-certified connected 3-regular
 * expander graph (charge[0] = 1, charge[v > 0] = 0 -> guaranteed UNSAT!).
 * Returns BOTH:
 *   - Exact CNF encoding (4 clauses of width 3 per vertex -> 4*nVerts clauses on 3*nVerts/2 edge vars)
 *   - Exact GF(2) linear system A x = b (nVerts equations on 3*nVerts/2 variables)
 *   - Exact graph spectral expansion certificate (lambda1, lambda2, spectralGap, cheegerLowerBound)
 */
export function buildTseitinExpanderInstance(nVerts, seed = 7701) {
  const graph = build3RegularExpanderGraph(nVerts, seed, nVerts <= 24 ? 12 : 4);
  const edges = graph.edges;
  const incident = Array.from({ length: nVerts }, () => []);
  for (let id = 0; id < edges.length; id++) {
    const [a, b] = edges[id];
    incident[a].push(id);
    incident[b].push(id);
  }

  const nVars = edges.length;
  const charges = new Uint8Array(nVerts);
  charges[0] = 1; // odd total charge -> guaranteed UNSAT!

  const clauses = [];
  const gf2Rows = [];
  for (let v = 0; v < nVerts; v++) {
    const inc = incident[v];
    if (inc.length !== 3) throw new Error(`Vertex ${v} is not degree 3`);
    const row = new Uint8Array(nVars);
    for (const e of inc) row[e] = 1;
    gf2Rows.push(row);

    const [e0, e1, e2] = inc;
    const target = charges[v];
    for (let mask = 0; mask < 8; mask++) {
      const b0 = mask & 1;
      const b1 = (mask >> 1) & 1;
      const b2 = (mask >> 2) & 1;
      if ((b0 ^ b1 ^ b2) !== target) {
        clauses.push([
          b0 ? -(e0 + 1) : e0 + 1,
          b1 ? -(e1 + 1) : e1 + 1,
          b2 ? -(e2 + 1) : e2 + 1
        ]);
      }
    }
  }

  return {
    nVerts,
    nVars,
    clauses,
    gf2Rows,
    charges,
    lambda1: graph.lambda1,
    lambda2: graph.lambda2,
    spectralGap: graph.spectralGap,
    cheegerLowerBound: graph.cheegerLowerBound,
    isRamanujan: graph.isRamanujan
  };
}

export function solveTseitinGF2(instance) {
  const t0 = performance.now();
  const res = solveGF2LinearSystem(instance.gf2Rows, instance.charges, instance.nVars);
  const elapsedMs = performance.now() - t0;
  return { sat: res.solvable, rank: res.rank, elapsedMs: Number(elapsedMs.toFixed(4)) };
}
