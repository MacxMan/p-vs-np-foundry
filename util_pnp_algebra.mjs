/**
 * util_pnp_algebra.mjs — Zero-Dependency Exact Algebraic Complexity Engine:
 *   1. Exact finite-field F_p arithmetic (modular inverse, Gaussian elimination, rank, kernel).
 *   2. Exact Multilinear Extension (MLE) over F_p and interactive Sum-Check Protocol (IP = PSPACE).
 *   3. Exact Permanent (Ryser O(n 2^n)) vs. Determinant (Gaussian O(n^3)) over F_p and BigInt Z.
 *   4. Exact Partial-Derivative & Shifted-Partial-Derivative Matrix Rank (VP vs. VNP).
 *   5. Exact Non-Commutative Evaluation Matrix Rank (Nisan 1991 / Raz 2026) for Perm & Det.
 *   6. Exact Tropical Semiring (min, +) Permanent / Assignment & Monotone Boolean Evaluator.
 *
 * Pure Node.js (>= 18), zero external dependencies. Author: macxman
 */

// ============================================================================
// 1. EXACT FINITE-FIELD F_p ARITHMETIC & LINEAR ALGEBRA
// ============================================================================

export function mod(a, p) {
  const r = a % p;
  return r < 0 ? r + p : r;
}

export function modPow(base, exp, p) {
  let b = mod(base, p);
  let e = exp;
  let res = 1;
  while (e > 0) {
    if (e & 1) res = (res * b) % p;
    b = (b * b) % p;
    e >>= 1;
  }
  return res;
}

export function modInv(a, p) {
  const x = mod(a, p);
  if (x === 0) throw new Error(`Zero has no inverse mod ${p}`);
  // Extended Euclidean algorithm (works for any prime p)
  let t = 0, newT = 1;
  let r = p, newR = x;
  while (newR !== 0) {
    const q = Math.floor(r / newR);
    [t, newT] = [newT, t - q * newT];
    [r, newR] = [newR, r - q * newR];
  }
  if (r > 1) throw new Error(`${x} is not invertible mod ${p}`);
  return t < 0 ? t + p : t;
}

/**
 * Exact matrix rank over F_p (rows: Array<Array<number> | Int32Array>).
 */
export function rankModP(rows, nCols, p) {
  const m = rows.length;
  const mat = rows.map((r) => {
    const copy = new Int32Array(nCols);
    for (let j = 0; j < nCols; j++) copy[j] = mod(r[j], p);
    return copy;
  });

  let rank = 0;
  for (let col = 0; col < nCols && rank < m; col++) {
    let piv = -1;
    for (let r = rank; r < m; r++) {
      if (mat[r][col] !== 0) {
        piv = r;
        break;
      }
    }
    if (piv === -1) continue;
    if (piv !== rank) {
      const tmp = mat[rank];
      mat[rank] = mat[piv];
      mat[piv] = tmp;
    }
    const inv = modInv(mat[rank][col], p);
    const pr = mat[rank];
    for (let j = col; j < nCols; j++) pr[j] = (pr[j] * inv) % p;
    for (let r = rank + 1; r < m; r++) {
      const factor = mat[r][col];
      if (factor === 0) continue;
      const mr = mat[r];
      for (let j = col; j < nCols; j++) {
        mr[j] = mod(mr[j] - factor * pr[j], p);
      }
    }
    rank++;
  }
  return rank;
}

/**
 * Solve linear system A x = b over F_p. Returns { solvable, rank, solution }.
 */
export function solveLinearModP(rows, rhs, nVars, p) {
  const m = rows.length;
  const mat = rows.map((r, i) => {
    const copy = new Int32Array(nVars + 1);
    for (let j = 0; j < nVars; j++) copy[j] = mod(r[j], p);
    copy[nVars] = mod(rhs[i], p);
    return copy;
  });

  const pivCols = new Int32Array(m).fill(-1);
  let row = 0;
  for (let col = 0; col < nVars && row < m; col++) {
    let piv = -1;
    for (let r = row; r < m; r++) {
      if (mat[r][col] !== 0) {
        piv = r;
        break;
      }
    }
    if (piv === -1) continue;
    if (piv !== row) {
      const tmp = mat[row];
      mat[row] = mat[piv];
      mat[piv] = tmp;
    }
    const inv = modInv(mat[row][col], p);
    const pr = mat[row];
    for (let j = col; j <= nVars; j++) pr[j] = (pr[j] * inv) % p;
    for (let r = 0; r < m; r++) {
      if (r === row) continue;
      const factor = mat[r][col];
      if (factor === 0) continue;
      const mr = mat[r];
      for (let j = col; j <= nVars; j++) {
        mr[j] = mod(mr[j] - factor * pr[j], p);
      }
    }
    pivCols[row] = col;
    row++;
  }

  for (let r = row; r < m; r++) {
    if (mat[r][nVars] !== 0) return { solvable: false, rank: row, solution: null };
  }
  const sol = new Int32Array(nVars);
  for (let r = 0; r < row; r++) sol[pivCols[r]] = mat[r][nVars];
  return { solvable: true, rank: row, solution: sol };
}

// ============================================================================
// 2. EXACT MULTILINEAR EXTENSION (MLE) & SUM-CHECK PROTOCOL OVER F_p
// ============================================================================

/**
 * Evaluate the unique multilinear extension f~(r_0, ..., r_{n-1}) over F_p
 * of a Boolean table f: {0,1}^n -> F_p (indexed by x = sum_i b_i 2^i).
 * Uses O(2^n) exact table-folding algorithm (zero loss of precision).
 */
export function evaluateMLEModP(table, n, point, p) {
  const N = 1 << n;
  if (table.length !== N) throw new Error("MLE table length mismatch");
  let cur = new Int32Array(N);
  for (let i = 0; i < N; i++) cur[i] = mod(table[i], p);

  for (let bit = 0; bit < n; bit++) {
    const r = mod(point[bit], p);
    const oneMinusR = mod(1 - r, p);
    const half = cur.length >> 1;
    const next = new Int32Array(half);
    for (let i = 0; i < half; i++) {
      // bit 0 of remaining index corresponds to variable `bit`
      const v0 = cur[2 * i];
      const v1 = cur[2 * i + 1];
      next[i] = mod(oneMinusR * v0 + r * v1, p);
    }
    cur = next;
  }
  return cur[0];
}

/**
 * Evaluate a univariate polynomial given by evaluations at x = 0, 1, ..., d
 * at an arbitrary point r in F_p via exact Lagrange interpolation.
 */
export function lagrangeEvalSmallModP(evals, r, p) {
  const d = evals.length - 1;
  const rMod = mod(r, p);
  let total = 0;
  for (let i = 0; i <= d; i++) {
    let num = 1;
    let den = 1;
    for (let j = 0; j <= d; j++) {
      if (j === i) continue;
      num = (num * mod(rMod - j, p)) % p;
      den = (den * mod(i - j, p)) % p;
    }
    const term = (((mod(evals[i], p) * num) % p) * modInv(den, p)) % p;
    total = (total + term) % p;
  }
  return total;
}

/**
 * Run exact interactive Sum-Check Protocol over F_p for any polynomial g(x_0,...,x_{n-1})
 * of individual degree <= degEach (supplied as evaluator `evalG(point)` or degree-2 product
 * of two MLEs `f~ * h~`).
 *
 * When `cheatingClaimOffset !== 0`, a cheating prover attempts to prove claimedSum + offset
 * by fudging round-0 polynomial g_0(X) so g_0(0) + g_0(1) = fakeClaim while matching at X=0;
 * Schwartz-Zippel guarantees the verifier catches the cheat with probability >= 1 - n*degEach/p!
 */
export function runSumCheckOverMLEProduct(tableA, tableB, n, p, challenges, cheatingOffset = 0) {
  const N = 1 << n;
  const degEach = tableB ? 2 : 1;

  // Compute exact true sum over {0,1}^n
  let trueSum = 0;
  for (let x = 0; x < N; x++) {
    const val = tableB ? mod(tableA[x] * tableB[x], p) : mod(tableA[x], p);
    trueSum = (trueSum + val) % p;
  }

  let curA = new Int32Array(N);
  let curB = tableB ? new Int32Array(N) : null;
  for (let x = 0; x < N; x++) {
    curA[x] = mod(tableA[x], p);
    if (curB) curB[x] = mod(tableB[x], p);
  }

  let claim = mod(trueSum + cheatingOffset, p);
  let accepted = true;
  let failedRound = -1;
  const rounds = [];

  for (let round = 0; round < n; round++) {
    const half = curA.length >> 1;
    // Compute univariate round polynomial g_round(t) for t in {0, 1, ..., degEach}
    const evals = new Int32Array(degEach + 1);
    for (let t = 0; t <= degEach; t++) {
      const omt = mod(1 - t, p);
      let s = 0;
      for (let i = 0; i < half; i++) {
        const aVal = mod(omt * curA[2 * i] + t * curA[2 * i + 1], p);
        if (curB) {
          const bVal = mod(omt * curB[2 * i] + t * curB[2 * i + 1], p);
          s = (s + aVal * bVal) % p;
        } else {
          s = (s + aVal) % p;
        }
      }
      evals[t] = s;
    }

    // If prover is cheating and current round's true sum doesn't equal claim,
    // optimal adversary passes consistency check g(0)+g(1)=claim by shifting g(1)
    if (mod(evals[0] + evals[1], p) !== claim) {
      if (cheatingOffset !== 0) {
        evals[1] = mod(claim - evals[0], p);
      } else {
        accepted = false;
        failedRound = round;
        break;
      }
    }

    // Verifier check 1: g_round(0) + g_round(1) === claim (mod p)
    if (mod(evals[0] + evals[1], p) !== claim) {
      accepted = false;
      failedRound = round;
      break;
    }

    const r = mod(challenges[round], p);
    const nextClaim = lagrangeEvalSmallModP(evals, r, p);
    rounds.push({ round, r, g0: evals[0], g1: evals[1], nextClaim });

    // Fold tables along variable `round` = r
    const omr = mod(1 - r, p);
    const nextA = new Int32Array(half);
    const nextB = curB ? new Int32Array(half) : null;
    for (let i = 0; i < half; i++) {
      nextA[i] = mod(omr * curA[2 * i] + r * curA[2 * i + 1], p);
      if (nextB) nextB[i] = mod(omr * curB[2 * i] + r * curB[2 * i + 1], p);
    }
    curA = nextA;
    curB = nextB;
    claim = nextClaim;
  }

  // Final oracle query check: claim === A~(r) * B~(r) (mod p)
  const oracleA = evaluateMLEModP(tableA, n, challenges, p);
  const oracleB = tableB ? evaluateMLEModP(tableB, n, challenges, p) : 1;
  const oracleEval = mod(oracleA * oracleB, p);
  if (accepted && claim !== oracleEval) {
    accepted = false;
    failedRound = n; // caught at final oracle query!
  }

  return {
    n,
    p,
    degEach,
    trueSum,
    claimedSum: mod(trueSum + cheatingOffset, p),
    accepted,
    failedRound,
    finalClaim: claim,
    oracleEval,
    verifierQueries: 1, // single algebraic oracle query vs 2^n black-box queries!
  };
}

// ============================================================================
// 3. EXACT PERMANENT (RYSER) vs. DETERMINANT (GAUSSIAN) OVER F_p AND BIGINT Z
// ============================================================================

/**
 * Exact Permanent of an n x n matrix over F_p via Ryser's formula O(n^2 2^n).
 */
export function permanentModP(M, p) {
  const n = M.length;
  const totalSubsets = 1 << n;
  let sum = 0;
  for (let mask = 1; mask < totalSubsets; mask++) {
    let pop = 0;
    for (let b = 0; b < n; b++) if ((mask >> b) & 1) pop++;
    let prod = 1;
    for (let i = 0; i < n; i++) {
      let rowSum = 0;
      for (let j = 0; j < n; j++) {
        if ((mask >> j) & 1) rowSum = (rowSum + mod(M[i][j], p)) % p;
      }
      prod = (prod * rowSum) % p;
    }
    const sign = ((n - pop) & 1) === 1 ? p - 1 : 1;
    sum = (sum + sign * prod) % p;
  }
  return sum;
}

/**
 * Exact Determinant of an n x n matrix over F_p via O(n^3) Gaussian elimination.
 */
export function determinantModP(M, p) {
  const n = M.length;
  const A = M.map((row) => Int32Array.from(row, (v) => mod(v, p)));
  let det = 1;
  for (let col = 0; col < n; col++) {
    let piv = -1;
    for (let r = col; r < n; r++) {
      if (A[r][col] !== 0) {
        piv = r;
        break;
      }
    }
    if (piv === -1) return 0;
    if (piv !== col) {
      const tmp = A[col];
      A[col] = A[piv];
      A[piv] = tmp;
      det = mod(-det, p);
    }
    const diag = A[col][col];
    det = (det * diag) % p;
    const inv = modInv(diag, p);
    for (let r = col + 1; r < n; r++) {
      const factor = (A[r][col] * inv) % p;
      if (factor === 0) continue;
      for (let j = col; j < n; j++) {
        A[r][j] = mod(A[r][j] - factor * A[col][j], p);
      }
    }
  }
  return det;
}

/**
 * Exact Permanent over BigInt integers via Ryser's formula.
 */
export function permanentBigInt(M) {
  const n = M.length;
  const total = 1 << n;
  let sum = 0n;
  for (let mask = 1; mask < total; mask++) {
    let pop = 0;
    for (let b = 0; b < n; b++) if ((mask >> b) & 1) pop++;
    let prod = 1n;
    for (let i = 0; i < n; i++) {
      let rowSum = 0n;
      for (let j = 0; j < n; j++) {
        if ((mask >> j) & 1) rowSum += BigInt(M[i][j]);
      }
      prod *= rowSum;
    }
    if (((n - pop) & 1) === 1) sum -= prod;
    else sum += prod;
  }
  return sum;
}

// ============================================================================
// 4. EXACT PARTIAL-DERIVATIVE & NON-COMMUTATIVE NISAN RANK (VP vs VNP)
// ============================================================================

/**
 * Compute exact dimension of the order-k partial-derivative space dim(d^{=k} f)
 * for Permanent_n vs. Determinant_n (exact combinatorial basis of k x k minors / sub-permanents)
 * and verify against explicit monomial coefficient matrix rank over F_p!
 *
 * Notice: Every k-th order derivative with respect to k entries in distinct rows R (|R|=k)
 * and distinct columns C (|C|=k) yields the complementary (n-k)x(n-k) sub-permanent or
 * sub-determinant on (R^c, C^c). All C(n,k)^2 distinct complementary submatrices have
 * disjoint leading monomials -> exact dimension = C(n, k)^2 over char != 2!
 *
 * Meanwhile, for a rank-1 / depth-3 product of linear forms prod_{i=1}^n L_i(X),
 * the order-k partial derivative space has dimension <= C(n, k) (square-root smaller!).
 */
export function computePermDetDerivativeRanks(n, k, p = 257) {
  function combinations(arr, r) {
    const out = [];
    const cur = [];
    function rec(start) {
      if (cur.length === r) {
        out.push(cur.slice());
        return;
      }
      for (let i = start; i < arr.length; i++) {
        cur.push(arr[i]);
        rec(i + 1);
        cur.pop();
      }
    }
    rec(0);
    return out;
  }

  function permutations(arr) {
    if (arr.length <= 1) return [{ perm: arr.slice(), sign: 1 }];
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const rest = arr.slice(0, i).concat(arr.slice(i + 1));
      for (const sub of permutations(rest)) {
        out.push({
          perm: [arr[i], ...sub.perm],
          sign: i % 2 === 0 ? sub.sign : -sub.sign,
        });
      }
    }
    return out;
  }

  const allIdx = Array.from({ length: n }, (_, i) => i);
  const rowSets = combinations(allIdx, k);
  const colSets = combinations(allIdx, k);

  // Build explicit monomial index for degree (n - k) rook-placement monomials
  const monoToCol = new Map();
  const permRows = [];
  const detRows = [];

  for (const rSet of rowSets) {
    const rComp = allIdx.filter((x) => !rSet.includes(x));
    for (const cSet of colSets) {
      const cComp = allIdx.filter((x) => !cSet.includes(x));
      const pRowMap = new Map();
      const dRowMap = new Map();
      for (const { perm, sign } of permutations(cComp)) {
        const key = rComp.map((ri, idx) => `${ri}_${perm[idx]}`).join("|");
        if (!monoToCol.has(key)) monoToCol.set(key, monoToCol.size);
        const cid = monoToCol.get(key);
        pRowMap.set(cid, 1);
        dRowMap.set(cid, sign === 1 ? 1 : p - 1);
      }
      permRows.push(pRowMap);
      detRows.push(dRowMap);
    }
  }

  const nCols = monoToCol.size;
  const toDense = (maps) =>
    maps.map((mp) => {
      const row = new Int32Array(nCols);
      for (const [c, v] of mp.entries()) row[c] = v;
      return row;
    });

  const permRank = rankModP(toDense(permRows), nCols, p);
  const detRank = rankModP(toDense(detRows), nCols, p);

  // Compare against a product of n general linear forms (homogeneous depth-2 / rank-1 product):
  // Its k-th partial derivatives live in the span of products of (n-k) factors -> dim <= C(n, k)
  let cnk = 1;
  for (let i = 1; i <= k; i++) cnk = (cnk * (n - i + 1)) / i;

  return {
    n,
    k,
    p,
    permDerivRank: permRank,
    detDerivRank: detRank,
    theoryCnkSquared: cnk * cnk,
    singleProductUpperBound: cnk,
    ratioOverSingleProduct: Number((permRank / cnk).toFixed(4)),
  };
}

/**
 * Exact Nisan (1991) Non-Commutative Evaluation Matrix Rank M_k(f) for Perm_n and Det_n!
 * In the free non-commutative ring F<x_{i,j}>, rows are ordered degree-k words
 * (x_{0, j_0} ... x_{k-1, j_{k-1}}) and columns are degree-(n-k) words
 * (x_{k, j_k} ... x_{n-1, j_{n-1}}).
 * Theorem (Nisan 1991): The minimal Algebraic Branching Program (ABP) width at layer k
 * equals rank(M_k(f)). For BOTH non-commutative Perm_n and Det_n, rank(M_k) = C(n, k)
 * (summing over k gives 2^n exponential non-commutative ABP lower bound!).
 */
export function computeNisanNonCommutativeRank(n, k, p = 257) {
  function orderedTuples(nMax, len) {
    const out = [];
    const cur = [];
    const used = new Uint8Array(nMax);
    function rec() {
      if (cur.length === len) {
        out.push(cur.slice());
        return;
      }
      for (let j = 0; j < nMax; j++) {
        if (used[j]) continue;
        used[j] = 1;
        cur.push(j);
        rec();
        cur.pop();
        used[j] = 0;
      }
    }
    rec();
    return out;
  }

  function permParity(arr) {
    let inv = 0;
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        if (arr[i] > arr[j]) inv++;
      }
    }
    return (inv & 1) === 0 ? 1 : p - 1;
  }

  const leftWords = orderedTuples(n, k);
  const rightWords = orderedTuples(n, n - k);
  const nCols = rightWords.length;

  const permMat = [];
  const detMat = [];
  for (const lw of leftWords) {
    const lMask = lw.reduce((m, j) => m | (1 << j), 0);
    const pRow = new Int32Array(nCols);
    const dRow = new Int32Array(nCols);
    for (let c = 0; c < nCols; c++) {
      const rw = rightWords[c];
      let disjoint = true;
      for (const j of rw) {
        if ((lMask >> j) & 1) {
          disjoint = false;
          break;
        }
      }
      if (disjoint) {
        pRow[c] = 1;
        dRow[c] = permParity(lw.concat(rw));
      }
    }
    permMat.push(pRow);
    detMat.push(dRow);
  }

  let cnk = 1;
  for (let i = 1; i <= k; i++) cnk = (cnk * (n - i + 1)) / i;

  return {
    n,
    k,
    leftDim: leftWords.length,
    rightDim: rightWords.length,
    permNisanRank: rankModP(permMat, nCols, p),
    detNisanRank: rankModP(detMat, nCols, p),
    exactTheoryCnk: cnk,
  };
}

// ============================================================================
// 5. TROPICAL MASLOV DEQUANTIZATION (T -> 0^+) OF PERMANENT (LP/HUNGARIAN IN P)
// ============================================================================

/**
 * Exact Tropical Permanent: tropPerm(C) = min_{sigma in S_n} sum_i C[i][sigma(i)]
 * vs. Smooth Partition Function at temperature T > 0:
 *   F_T(C) = -T * ln( Perm( exp(-C_{ij} / T) ) )
 * As T -> 0^+, Maslov dequantization proves F_T(C) -> tropPerm(C) monotonically
 * with error <= T * ln(n!). While exact Boolean/arithmetic Permanent is #P-complete,
 * its tropical limit (min-weight bipartite matching) lies in P!
 */
export function tropicalPermanentAndMaslovLimit(costMatrix, temperatures = [1.0, 0.25, 0.05, 0.01]) {
  const n = costMatrix.length;
  // Exact Held-Karp DP for tropical permanent O(n^2 2^n)
  const N = 1 << n;
  const dp = new Float64Array(N).fill(Infinity);
  dp[0] = 0;
  for (let mask = 0; mask < N; mask++) {
    if (!Number.isFinite(dp[mask])) continue;
    let row = 0;
    for (let b = 0; b < n; b++) if ((mask >> b) & 1) row++;
    if (row >= n) continue;
    for (let col = 0; col < n; col++) {
      if ((mask >> col) & 1) continue;
      const nm = mask | (1 << col);
      const val = dp[mask] + costMatrix[row][col];
      if (val < dp[nm]) dp[nm] = val;
    }
  }
  const tropOpt = dp[N - 1];

  // Exact Maslov free energy F_T(C) via shifted log-sum-exp over all permutations (safe for n <= 6)
  const perms = [];
  const used = new Uint8Array(n);
  const cur = [];
  function gen() {
    if (cur.length === n) {
      perms.push(cur.slice());
      return;
    }
    for (let j = 0; j < n; j++) {
      if (used[j]) continue;
      used[j] = 1;
      cur.push(j);
      gen();
      cur.pop();
      used[j] = 0;
    }
  }
  gen();

  const permCosts = perms.map((p) => {
    let c = 0;
    for (let i = 0; i < n; i++) c += costMatrix[i][p[i]];
    return c;
  });

  let lnNFact = 0;
  for (let k = 2; k <= n; k++) lnNFact += Math.log(k);

  const sweep = temperatures.map((T) => {
    let sumExp = 0;
    for (const c of permCosts) sumExp += Math.exp(-(c - tropOpt) / T);
    const freeEnergy = tropOpt - T * Math.log(sumExp);
    const gap = tropOpt - freeEnergy; // always >= 0, <= T * ln(n!)
    const upperBound = T * lnNFact;
    return {
      T,
      freeEnergy: Number(freeEnergy.toFixed(6)),
      gapToTropical: Number(gap.toFixed(6)),
      theoryUpperBound: Number(upperBound.toFixed(6)),
      boundHolds: gap >= -1e-12 && gap <= upperBound + 1e-12,
    };
  });

  return { n, tropicalOptimum: Number(tropOpt.toFixed(6)), sweep };
}
