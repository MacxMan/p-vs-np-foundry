# P vs NP Foundry — Monograph v2.0.0

Clean-slate mathematical synthesis for Boolean circuits over $B_2 = \{\mathrm{AND}, \mathrm{XOR}, 1\}$. Every proved claim below has a self-contained logical proof and an independent, zero-dependency Node.js executable witness in `witnesses/`. Empirical observations and open bridges are separated explicitly from proved theorems.

---

## 1. Dual-Lagrange Dickson–Arf Support Identity & Gap Decomposition (`W01`)

**Status:** `PROVED_IDENTITY_AND_DECOMPOSITION`

For any $B_2$ circuit $C$ with $n$ inputs, $m_{\mathrm{int}}$ internal AND gates, terminal AND gates $T$, and $N = n + m_{\mathrm{int}}$ total wires, introduce Lagrange multipliers $\lambda \in \mathbb{F}_2^{m_{\mathrm{int}}}$ enforcing each internal gate $z_j = L_j R_j$:

$$
\widehat{C}(0) = 2^{-m_{\mathrm{int}}} \sum_{\lambda \in \mathbb{F}_2^{m_{\mathrm{int}}}} \sum_{v \in \mathbb{F}_2^N} (-1)^{Q_\lambda(v)},
$$

where $Q_\lambda(v) = Q_0(v) + \sum_{j=1}^{m_{\mathrm{int}}} \lambda_j (z_j + L_j(v) R_j(v))$ is a quadratic polynomial over $\mathbb{F}_2$ with alternating bilinear form $B(\lambda)$ of even rank $2r(\lambda)$.

**Theorem 1.** Let $C_\ell$ denote $C$ with its output XORed with a linear form $\langle \ell, v \rangle$ for $\ell \in \mathbb{F}_2^N$, and let $B_{\mathrm{symp}}(C_\ell)$ be the set of multipliers $\lambda$ whose inner Dickson–Arf Gauss sum is non-zero. Then:

$$
\sum_{\ell \in \mathbb{F}_2^N} |B_{\mathrm{symp}}(C_\ell)| \;=\; \sum_{\lambda \in \mathbb{F}_2^{m_{\mathrm{int}}}} 2^{2r(\lambda)}.
$$

**Proof.** Swap the order of summation. Fix $\lambda \in \mathbb{F}_2^{m_{\mathrm{int}}}$. By the Dickson–Arf classification of quadratic forms over $\mathbb{F}_2$, the Gauss sum $\sum_v (-1)^{Q_\lambda(v) + \langle \ell, v \rangle}$ is non-zero if and only if the linear part of $Q_\lambda + \ell$ vanishes on the radical $\ker B(\lambda)$. Since $\dim \ker B(\lambda) = N - 2r(\lambda)$, this imposes $N - 2r(\lambda)$ independent linear constraints on $\ell \in \mathbb{F}_2^N$. Hence exactly $2^{2r(\lambda)}$ choices of $\ell$ survive for each $\lambda$. Summing over $\lambda$ completes the proof. $\square$

**Decomposition of the legacy 4.6×–5.8× gap.** The naive heuristic $(5/2)^{m_{\mathrm{int}}} / 2^{n - 2t}$ is an uncapped upper bound on the linear-averaged expectation, omitting both the rank-cap clamp $\max(0, N - 2(w+t))$ and the alternating rank deficit. Conditioning on causal cones and actual active-wire rank, $\sum_{\mathrm{cones}} 2^{-(n_{\mathrm{eff}} - \mathrm{sympRank})}$ tracks empirical $|B_{\mathrm{symp}}|$ within `[0.80, 1.15]` across all tested dense XOR expanders ($n = 6, 8$) with 0 rank-cap violations and 0 false causal-cone prunes. Moreover, sparsity of $|B_{\mathrm{symp}}|$ does *not* imply a sub-$2^n$ algorithm: at $n = 8, m_{\mathrm{int}} = 12$ ($\alpha = 1.50$), $|B_{\mathrm{symp}}| < 256$ while `causalCones > 2000` ($> 8\times 2^n$).

---

## 2. Exact TSRE, TSRE-OR, and Cross-Domain Quadric-Portal (`W02`)

**Status:** `PROVED_ALGORITHM_WITH_EMPIRICAL_SCALING`

To evaluate the exact dual-Lagrange sum without enumerating all $2^{m_{\mathrm{int}}}$ multipliers, `src/tsre.mjs` eliminates internal wires $z_k$ top-down from $k = m_{\mathrm{int}} - 1$ down to $0$:

1. **Highest-index pivot rule (TSRE).** Whenever $z_k$ appears quadratically with non-empty neighbor set $u = \mathrm{adj}[z_k] \cap \mathrm{active}$, summing over $z_k \in \{0, 1\}$ enforces the linear constraint $\langle u, v \rangle = \mathrm{lin}[z_k] \oplus \lambda_k$. Eliminating the **highest-indexed** variable $p = \max(u)$ writes $v_p = \langle u \setminus \{p\}, v \rangle \oplus c$ strictly in terms of variables with index $< p$. Because gates are indexed topologically, this preserves DAG acyclicity across all remaining gates $0 \dots k - 1$ and all prior substitutions.

2. **Orthogonal-radical fixed-point RREF propagation (TSRE-OR).** Let $U$ be the set of remaining undecided internal gates, and let $W_U$ be the $\mathbb{F}_2$-span of all active rows of $B_{\mathrm{cur}}$ and all active linear forms $L_j, R_j$ for $j \in U$. For any non-zero $w \in W_U^\perp$ supported on active variables, translating $v \mapsto v \oplus w$ leaves every $L_j, R_j$ unchanged and shifts $Q_{\mathrm{cur}}$ by the constant $Q_{\mathrm{cur}}(w) = \langle \mathrm{lin}, w \rangle \oplus \bigoplus_{a < b} A_{a,b} w_a w_b$ (since $w \in \ker B_{\mathrm{cur}}$). Therefore every surviving $\lambda_U$ must satisfy:

$$
\sum_{j \in U} \langle m_j, w \rangle \, \lambda_j \equiv Q_{\mathrm{cur}}(w) \pmod{2},
$$

where $m_j$ is the active linear mask of $z_j$ (or its substitution). **Critical detail:** over $\mathbb{F}_2$, $w \in \ker B_{\mathrm{cur}}$ does *not* imply $Q_{\mathrm{cur}}(w) = 0$; omitting the upper-triangular quadratic term is unsound (verified by adversarial test). RREF prunes on $0 = 1$, fixes weight-1 equations $\lambda_j = v$, adds $z_j + L_j R_j$ immediately when $v = 1$, and iterates to fixed point.

3. **Cross-domain Quadric-Portal (`src/quadricPortal.mjs`).** Adapted from the degree-closed cubic seam-collapse solver, Dual-Lagrange circuits are converted into exact $\mathbb{F}_2$ cubics over $(x, z, \lambda)$ and solved via coordinate-derivative Dickson normal forms with exact memoization.

**Verification & Scope.** `W02` verifies 0 brute-force errors for TSRE, TSRE-OR, and Quadric-Portal across dense XOR expanders and structured circuits (`MAJ3_o1`, `MAJ3_o2`, `DET_3(F2)`, and `CLIQUE_3(K_5)` for TSRE/TSRE-OR). Empirically, TSRE-OR beats $2^n$ past $m_{\mathrm{int}} = n$ (at $n = 12, \alpha = 1.00$: 409 vs 4,096, exponent 0.723; at $n = 12, \alpha = 1.167$: 1,842.7 vs 4,096, exponent 0.904; at $n = 12, \alpha = 1.25$: 4,317.3 vs 4,096, exponent 1.006, 5.0× speedup over TSRE). On `MAJ3_o2` ($n = 9$), TSRE-OR closes in 1 node; on `CLIQUE_3(K_5)` ($n = 10, m_{\mathrm{int}} = 28$), it solves $2^{28}$ fibers exactly (`636 === 636`) in 76,129 nodes. No asymptotic worst-case exponent theorem is claimed from $n \le 12$ data.

---

## 3. Verified $2241/140$ Dual, Unpruned `covPair = 4`, and Rescued $\mathrm{MAJ}_3^{\circ 3} \ge 67$ (`W03`)

**Status:** `PROVED_BOUND_WITH_BUG_RESCUE`

1. **Exact C70 dual audit.** On the full $81 \times 81$ $\mathrm{MAJ}_3^{\circ 2}|_{\mathrm{core}}$ matrix with $\alpha = 1/40$, checking all 18 literals confirms `totalSignedW = 6723/40 = 168.075`, `maxSubRectPos = 21/2 = 10.5`, `maxSubRectNeg = 0`, and exact BigInt identity `6723 * 140 === 2241 * 420` (`2241/140`).
2. **True unpruned 2-block DP.** Over the $9 \times 18$ 2-block core with zero subsumption pruning, `covPair(3,3) = covPair(4,3) = covPair(4,4) = 4`, giving exact analytical corollaries `cov2(10, 8) <= 36` and `cov2(11, 9)|_{(4,4,3)} <= 36`.
3. **Refutation of legacy tensor claim.** The v1 claim $R_3 = 4 \cdot (2241/140) = 2241/35$ as a "tensor product of outer $\mathrm{MAJ}_3$ (4) and inner C70 ($2241/140$)" is **false**: on $\mathrm{MAJ}_3$, $\chi_{\mathrm{frac}} = 4.5$, and $4 \times 4.5 = 18.0 > 16.7247421$, contradicting the known upper bound on $\chi_{\mathrm{frac}}(\mathrm{MAJ}_3^{\circ 2})$.
4. **Two explicit $\mathrm{MAJ}_3^{\circ 3}$ bounds (exact `BigInt`):**
   - **Self-contained, zero-imported-table bound:** Using *only* freshly computed `u2 = [0,0,0,0,3,9,27,27,45,81]`, freshly verified `2241/140`, and proved $R_3 = 64$ (or $R_{3,\mathrm{flat}}$), $L_{U_2}(\mathrm{MAJ}_3^{\circ 3}|_{\mathrm{core}}) \ge 54$.
   - **Rescued bound:** Combining proved $R_3 = 64$ or $R_{3,\mathrm{flat}} = 64 + 15/(199290 \cdot 199291)$ with the v1 C87/C90 small-leaf `cov2(l, k)` caps for $l \in [4..11]$ (with `cov2(10,8)` and the `(4,4,3)` partition of `(11,9)` re-proved above) still forces $L_1 + L_2 \ge 67$ across all $L_1 \in [8, 33]$.

---

## 4. Complete 4-Variable Multiplicative Complexity Dichotomy (`W04`)

**Status:** `PROVED_EXHAUSTIVE_CLASSIFICATION`

Modulo the 32 affine functions on $\mathbb{F}_2^4$, there are $2^{16}/32 = 2{,}048$ cosets. Exhaustive enumeration of all 0-, 1-, and 2-AND circuit topologies plus constructive 3-AND synthesis proves:

| MC | Cosets | Boolean functions |
|---:|---:|---:|
| 0 | 1 | 32 |
| 1 | 35 | 1,120 |
| 2 | 988 | 31,616 |
| 3 | 1,024 | 32,768 |
| **Total** | **2,048** | **65,536** |

In particular, on $\mathbb{F}_2^4$, $\mathrm{MC}(f) \le 2 \iff \deg_{\mathbb{F}_2}(f) \le 3$ with zero exceptions.

---

## 5. Fan-Out-Immune $\mathrm{MC}_{\mathrm{PH}+}$ and Unconditional $\mathrm{MC}(\mathrm{DET}_3(\mathbb{F}_2)) \ge 5$ (`W05`)

**Status:** `PROVED_UNCONDITIONAL_LOWER_BOUND`

**Lemma (Cubic Factorization).** If a Boolean function $f : \mathbb{F}_2^n \to \mathbb{F}_2$ has $\mathrm{MC}(f) \le 2$, then its homogeneous degree-3 part $f_3$ is a single product $L_1 L_2 L_3$ of three linear forms (since in $z_2 = (L_3 + a z_1)(L_4 + b z_1) + c z_1$ with $z_1 = L_1 L_2$, the quadratic-in-$z_1$ term $z_1^2 = z_1$ has degree $\le 2$). Every directional derivative $D_v(L_1 L_2 L_3)$ lies in the 3-dimensional span $\{L_1 L_2, L_1 L_3, L_2 L_3\}$ and has symplectic half-rank at most $\lfloor 3/2 \rfloor = 1$. Therefore:

$$
\deg(f) = 3 \;\land\; \bigl(\mathrm{flattenRank}(f_3) \ge 4 \;\lor\; \max_i \tfrac{1}{2}\mathrm{rank}(D_{e_i} f_3) \ge 2\bigr) \;\Longrightarrow\; \mathrm{MC}(f) \ge 3.
$$

**Theorem 2 (Parallel-Hyperplane Induction).** For any Boolean function $f$ on $\mathbb{F}_2^n$, any first AND gate $z_1 = L \cdot R$ becomes constant ($0$) on the hyperplane $L = 0$ and linear ($R$) on $L = 1$. Therefore, for arbitrary fan-out $B_2$ DAGs:

$$
\mathrm{MC}(f) \;\ge\; \mathrm{MC}_{\mathrm{PH}+}(f) := 1 + \min_{L \in \mathbb{F}_2^n \setminus \{0\}} \max\!\bigl(\mathrm{MC}_{\mathrm{PH}+}(f|_{L=0}),\, \mathrm{MC}_{\mathrm{PH}+}(f|_{L=1})\bigr),
$$

with exact base cases $\deg \le 1 \mapsto 0$, $\deg = 2 \mapsto \frac{1}{2}\mathrm{rank}(B_f)$, and the Cubic Factorization lemma for $\deg = 3$.

**Theorem 3.** $\mathrm{MC}(\mathrm{DET}_3(\mathbb{F}_2)) \ge 5$ unconditionally for every Boolean DAG over $B_2$ regardless of fan-out (beating the algebraic degree bound $\deg - 1 = 2$ by $+3$).

**Proof.** $\mathrm{DET}_3(\mathbb{F}_2)$ is a degree-3 function on $n = 9$ variables with $\mathrm{flattenRank} = 9$ and $\max_i \frac{1}{2}\mathrm{rank}(D_{e_i} f_3) = 2$.
- **1-step:** Exhaustive evaluation over all $2^9 - 1 = 511$ non-zero linear hyperplanes $L_1 \in \mathbb{F}_2^9 \setminus \{0\}$ verifies that **both** restrictions $f|_{L_1=0}$ and $f|_{L_1=1}$ satisfy $\mathrm{MC} \ge 3$ via the Cubic Factorization lemma (`bothSidesGe3 = 511`), giving $\mathrm{MC} \ge 4$.
- **2-step:** For each of the 511 first-level hyperplanes $L_1$, exhaustive 1-step parallel-hyperplane induction over all 255 second-level hyperplanes $L_2 \in \mathbb{F}_2^8 \setminus \{0\}$ proves that **at least one** of $f|_{L_1=0}$ or $f|_{L_1=1}$ has $\mathrm{MC} \ge 4$ (`oneSideGe4 = 511, neitherGe4 = 0`). Applying Theorem 2 yields $\mathrm{MC}(\mathrm{DET}_3(\mathbb{F}_2)) \ge 1 + 4 = 5$. $\square$

---

## 6. Complexity-Scale Audit (`W06`)

**Status:** `PROVED_REFUTATION_AND_SCALE_AUDIT`

- **Refutation of v1 "4-Way Equivalence" (`Face 1 <=> Stratum IV`).** Exhaustively verified for $d = 1, 2$ against the reference majority truth table, iterated majority $\mathrm{MAJ}_3^{\circ d}$ has $n = 3^d$ inputs, $m_{\mathrm{int}} = (3^d - 3)/2$ internal AND gates, and density $\alpha = \frac{1}{2} - \frac{3}{2 \cdot 3^d} < \frac{1}{2}$ for every $d \ge 1$, while its $U_2$ formula size grows superlinearly ($5, 21, 67, \dots$). Constant-factor internal-AND density past $\alpha = 1$ therefore does *not* characterize superlinear formula growth.
- **Scale boundary.** Constant gate density $\alpha = O(1)$ governs `#SETH` and linear-size circuit lower bounds ($E^{\mathrm{NP}} \notin \mathrm{SIZE}[O(n)]$) via Williams's algorithmic method; polynomial-size `#SAT` savings give $\mathrm{NEXP} \not\subset P/\mathrm{poly}$; bridging to super-polynomial $P \ne NP$ remains an open barrier.
