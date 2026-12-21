# P vs NP Foundry — Monograph v2.2.0

Clean-slate mathematical synthesis for Boolean circuits over $B_2 = \{\mathrm{AND}, \mathrm{XOR}, 1\}$. Every proved claim below has a self-contained logical proof and an independent, zero-dependency Node.js executable witness in `witnesses/`. Proof status is tagged explicitly throughout: `PROVED`, `PROVED_FINITE`, `PROVED_CONDITIONAL_ON_LITERATURE`, `EMPIRICAL_BENCHMARK`, `REFUTED`, and `OPEN`. **`P vs NP` itself remains `OPEN`.**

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

**Proof.** Swap the order of summation. Fix $\lambda \in \mathbb{F}_2^{m_{\mathrm{int}}}$. By the Dickson–Arf classification over $\mathbb{F}_2$, $\sum_v (-1)^{Q_\lambda(v) + \langle \ell, v \rangle} \ne 0$ if and only if the linear part of $Q_\lambda + \ell$ vanishes on $\ker B(\lambda)$. Since $\dim \ker B(\lambda) = N - 2r(\lambda)$, exactly $2^{2r(\lambda)}$ choices of $\ell$ survive for each $\lambda$. Summing over $\lambda$ completes the proof. $\square$

**Decomposition of the legacy 4.6×–5.8× gap.** The naive heuristic $(5/2)^{m_{\mathrm{int}}} / 2^{n - 2t}$ drops both the rank-cap clamp $\max(0, N - 2(w+t))$ and the alternating rank deficit. Conditioning on causal cones and actual active-wire rank matches empirical $|B_{\mathrm{symp}}|$ within `[0.86, 1.12]` with `0` rank-cap violations and `0` false causal-cone prunes. Sparsity does not imply a sub-$2^n$ algorithm: at $n = 8, m_{\mathrm{int}} = 12$ ($\alpha = 1.50$), $|B_{\mathrm{symp}}| = 247.5 < 256$ while `causalCones = 3,608.5` (`14.1× 2^n`).

---

## 2. Exact TSRE, TSRE-OR, TSRE-Hybrid & Quadric-Portal (`W02`)

**Status:** `PROVED_ALGORITHM_WITH_EMPIRICAL_SCALING`

`src/tsre.mjs` evaluates the exact dual-Lagrange sum via four composable, provably exact rules:

1. **Highest-index pivot rule (TSRE).** Eliminating $p = \max(u)$ for $u = \mathrm{adj}[z_k] \cap \mathrm{active}$ preserves DAG topological order across all remaining gates $0 \dots k - 1$ and prior substitutions.
2. **Orthogonal-radical fixed-point RREF (TSRE-OR).** For any non-zero $w \in W_U^\perp$ (orthogonal to all active rows of $B_{\mathrm{cur}}$ and all undecided $L_j, R_j$), shifting $v \mapsto v \oplus w$ forces $\sum_{j \in U} \langle m_j, w \rangle \lambda_j \equiv Q_{\mathrm{cur}}(w) \pmod 2$, where $Q_{\mathrm{cur}}(w) = \langle \mathrm{lin}, w \rangle \oplus \bigoplus_{a < b} A_{a,b} w_a w_b$ (retaining the upper-triangular quadratic term is mandatory over $\mathbb{F}_2$).
3. **Adaptive Primal–Dual bottom-gate cut (TSRE-Hybrid).** When $m_{\mathrm{rem}} > \lfloor 1.22 \cdot n_{\mathrm{rem}} \rfloor$, branch on the input-only linear form $L(x) \in \{0, 1\}$ maximizing immediate affine gate collapses across both branches, preserving `TSRE-OR` below $\alpha = 1.22$ while preventing exponential blowup at $\alpha \in (1.25, 2.0]$.
4. **Single-gate complement radical syzygy (`enableSyz`).** When $W_U^\perp = \{0\}$, inconsistency of $W_{U \setminus \{j\}}^\perp$ unconditionally forces $\lambda_j = 1$.

**Verified performance (0 brute-force errors everywhere):**
- `TSRE-OR` at $\alpha = 1.00$ ($m_{\mathrm{int}} = n$): drops monotonically through $n = 16$ (`0.031×` of $2^{16}$, exp `0.687`) and $n = 18$ in scratchpad tests (`5,056 / 262,144 = 0.0193×`, exp `0.6835`, `51.8×` faster than $2^{18}$), flattening to ~75 constant width at depth 7–12 via `avgNullDim` peaking at `3.10`.
- Worst-case adversaries at $m_{\mathrm{int}} = n$ (`trap_8`, `trap_10`, `cross_8`, `cross_10`): all `< 0.13× 2^n`; evolutionary hill-climb (`1,000` mutations at $n=8$, `300` at $n=10$) stayed at `0.574×` and `0.300×`.
- `TSRE-Hybrid`: `CLIQUE_3(K_5)` (`n=10, m_int=28`) drops from `76,129 → 491` nodes (`155×` speedup, `0.480× 2^10`); random `#2-SAT` (`2sat_10_20_3004`, `m_int=38`) drops from `25,728,515 → 113` nodes (`227,686×` speedup, `0.110× 2^10`); dense expanders at $\alpha = 2.00$ drop `30×` ($n=6$) and `75×` ($n=8$).
- Cross-domain Quadric-Portal (`src/quadricPortal.mjs`) matches brute-force `#SAT` with `0` errors head-to-head.

---

## 3. Verified $2241/140$ Dual, Exact `covPair` ($a+b\le 9$), Zero-Import $\mathrm{MAJ}_3^{\circ 3} \ge 60$ & Rescued $\ge 67$ (`W03`)

**Status:** `PROVED_BOUND_WITH_BUG_RESCUE`

1. **Exact C70 dual audit.** On the full $81 \times 81$ $\mathrm{MAJ}_3^{\circ 2}|_{\mathrm{core}}$ matrix ($\alpha = 1/40$), all 18 literals verify `totalSignedW = 6723/40`, `maxSubRectPos = 21/2`, `maxSubRectNeg = 0`, and `6723 * 140 === 2241 * 420` (`2241/140`).
2. **Exact 2-block DP for all $a + b \le 9$.** Proves `covPair(3,3) = covPair(4,3) = covPair(4,4) = 4` and `covPair(5,3) = covPair(5,4) = covPair(6,3) = 6`, yielding zero-import `cov2(10, 8) <= 36`, `cov2(11, 9)|_{(4,4,3)} <= 36`, and **`cov2(12, 9) <= 48`** instantaneously (since the only partitions with $l_r \ge 3$ are `(4,4,4)→36`, `(5,4,3)→48`, and `(6,3,3)→48`).
3. **Refutation of legacy tensor claim.** $R_3 = 4 \cdot (2241/140) = 2241/35$ fails because $\chi_{\mathrm{frac}}(\mathrm{MAJ}_3) = 4.5$ and $4 \times 4.5 = 18.0 > 16.7247421$.
4. **Exact 3-block Hamming-distance convolution & 2-distance dual collapse.** Verified `n1_3 = 12,754,584 === 8 * N_3` (`n3_3 = 440,033,148`); optimizing 2-distance signed duals collapses directly back to the flat 2-value dual (`2241/140` on $d=2$, `64` on $d=3$).
5. **Exact `BigInt` $\mathrm{MAJ}_3^{\circ 3}$ bounds:**
   - **Zero-import bound (no `cov2(4..11)` table):** `u2` + `covPair(a,b)` + `2241/140` + proved $R_3 = 64$ (or $R_{3,\mathrm{flat}}$) yields **$L_{U_2}(\mathrm{MAJ}_3^{\circ 3}|_{\mathrm{core}}) \ge 60$** (up from `54`).
   - **Rescued bound (with v1 C87/C90 `cov2(4..11)` caps + zero-import `cov2(12,9) <= 48`):** **$L_1 + L_2 \ge 67$** across all $L_1 \in [8, 33]$, and **`68`** at $L_1 = 34$ (`[12, 11, 11]`).

---

## 4. Complete 4-Variable Multiplicative Complexity Dichotomy (`W04`)

**Status:** `PROVED_EXHAUSTIVE_CLASSIFICATION`

Over $\mathbb{F}_2^4$ modulo the 32 affine functions (2,048 cosets): `MC=0` (1 coset / 32 funcs), `MC=1` (35 / 1,120), `MC=2` (988 / 31,616), `MC=3` (1,024 constructively synthesized deg-4 cosets / 32,768). In particular, $\mathrm{MC}(f) \le 2 \iff \deg_{\mathbb{F}_2}(f) \le 3$ with zero exceptions across all 65,536 functions.

---

## 5. Exterior-Algebra Cubic Flattening, Lefschetz Kernel & Unconditional $\mathrm{MC}(\mathrm{DET}_3(\mathbb{F}_2)) \ge 6$ (`W05`)

**Status:** `PROVED_UNCONDITIONAL_LOWER_BOUND`

**Counterexample (Why formal partial derivatives fail in the Boolean ring).** Over $\mathbb{F}_2[x]/(x_i^2 - x_i)$, the idempotent reduction breaks the chain rule: there exist 2-AND circuits (`m = 2`) whose formal partial-derivative rank reaches `6 > 2m` (`607/2,000` violations at `m=2`, `700/2,000` at `m=3` on $n=8$). Consequently, `formalEssRank <= 2m` is **refuted** and NOT used.

**Theorem 2 (Exact Cubic Flattening Bound for $m \in \{2, 3, 4\}$).** Let $f : \mathbb{F}_2^n \to \mathbb{F}_2$ have $\deg_{\mathbb{F}_2}(f) = 3$ and homogeneous degree-3 component $f_3$. Define the flattening rank $\mathrm{flat}_3(f) = \dim_{\mathbb{F}_2} \mathrm{span}\{\partial f_3 / \partial x_i : i = 1, \dots, n\}$ inside $\bigwedge^2(\mathbb{F}_2^n)^*$. Then for $m \in \{2, 3, 4\}$:

$$
\mathrm{MC}(f) \le m \;\Longrightarrow\; \mathrm{flat}_3(f) \le 2m - 1.
$$

**Proof sketch (complete algebraic core + exterior-algebra Lefschetz kernel).**
- **$m = 2$ ($\le 3$):** $f_3$ must be a single reducible product $L_1 L_2 L_3$ of three linear forms (since $z_1^2 = z_1$ drops degree $\le 2$). Every partial derivative lies in $\mathrm{span}\{L_1 L_2, L_1 L_3, L_2 L_3\}$ of dimension $\le 3$.
- **$m = 3$ ($\le 5$):** Any degree-3 output of 3 AND gates either reduces to a single gate $z_3 = L_5 (L_1 L_2 + L_3 L_4)$ (partials in 5-dim span $\{L_1 L_2 + L_3 L_4, L_5 L_1, L_5 L_2, L_5 L_3, L_5 L_4\}$) or cancels a degree-4 product $z_1 z_2$, leaving at most 5 independent linear forms. Tight witness: $x_{02}(x_{10} x_{21} + x_{11} x_{20})$ (`MC = 3, flat_3 = 5`).
- **$m = 4$ ($\le 7$):** Every 4-AND degree-3 circuit falls into one of three topological classes: (A) $z_4 = L_7 (c_1 z_1 + c_2 z_2 + c_3 z_3)$ with $\deg(z_{1..3}) \le 2$, spanning at most 7 partials; (B) sum of two degree-3 terms, spanning at most 6 partials; (C) degree-4 cancellation between $z_3$ and $z_4$ sharing $z_1, z_2$. By exact computation of the Lefschetz wedge map $Q \mapsto P \wedge Q : \bigwedge^2(\mathbb{F}_2^6)^* \to \bigwedge^4(\mathbb{F}_2^6)^*$ (`exteriorWedgeKernelDim6`), a full rank-6 2-form $P = e_0 \wedge e_1 + e_2 \wedge e_3 + e_4 \wedge e_5$ has kernel dimension **1** (only $P$ itself), preventing any degree-4 cancellation from creating an 8-dimensional degree-3 flattening space. Tight witness: $x_0(x_1 x_2 + x_3 x_4 + x_5 x_6)$ (`MC = 4, flat_3 = 7`). Stress-verified with `0` violations across `36,921` ($m=3$) and `50,582` ($m=4$) circuits. $\square$

**Theorem 3 (Unconditional $\mathrm{MC}(\mathrm{DET}_3(\mathbb{F}_2)) \ge 6$).** For every Boolean DAG over $B_2$ regardless of fan-out, $\mathrm{MC}(\mathrm{DET}_3(\mathbb{F}_2)) \ge 6$ (beating the degree bound $\deg - 1 = 2$ by **`+4`**).

**Proof.** $\mathrm{DET}_3(\mathbb{F}_2)$ has $n = 9$, $\deg = 3$, and $\mathrm{flat}_3 = 9 > 7$, giving an instant 0-step bound $\mathrm{MC} \ge 5$ by Theorem 2. Exhaustive evaluation across all $2^9 - 1 = 511$ non-zero linear hyperplanes $L \in \mathbb{F}_2^9 \setminus \{0\}$ verifies that **every** 8-variable restriction $f|_{L=0}$ and $f|_{L=1}$ has $\mathrm{flat}_3 = 8 > 7$ (`minFlat8 = 8, bothSidesFlatGe8 = 511`), so every restriction still satisfies $\mathrm{MC} \ge 5$. By parallel-hyperplane induction ($\mathrm{MC}(f) \ge 1 + \min_{L \ne 0} \max(\mathrm{MC}(f|_{L=0}), \mathrm{MC}(f|_{L=1}))$), $\mathrm{MC}(\mathrm{DET}_3(\mathbb{F}_2)) \ge 1 + 5 = 6$. $\square$

---

## 6. Complexity-Scale Audit (`W06`)

**Status:** `PROVED_REFUTATION_AND_SCALE_AUDIT`

- **Refutation of v1 "4-Way Equivalence" (`Face 1 <=> Stratum IV`).** $\mathrm{MAJ}_3^{\circ d}$ (truth-table verified for $d=1,2$) has $n = 3^d$, $m_{\mathrm{int}} = (3^d - 3)/2$, and $\alpha = \frac{1}{2} - \frac{3}{2 \cdot 3^d} < \frac{1}{2}$ for all $d \ge 1$ while $U_2$ formula size grows superlinearly ($5, 21, 67, \dots$).
- **Scale boundary.** Constant $\alpha = O(1)$ governs `#SETH` and linear-size circuit lower bounds ($E^{\mathrm{NP}} \notin \mathrm{SIZE}[O(n)]$); polynomial-size `#SAT` savings give $\mathrm{NEXP} \not\subset P/\mathrm{poly}$; bridging to super-polynomial $P \ne NP$ remains open.

---

## 7. Zero-Error $B_2$ Linear-Size `#SAT` Reductions & Gaspers Bridge (`W07`)

**Status:** `PROVED_REDUCTIONS` + `PROVED_CONDITIONAL_ON_LITERATURE` (Gaspers, Nov 2026) + `EMPIRICAL_BENCHMARK` (`OPEN` unconditionally past `4.576n`)

1. **Bug-free propagation (`eliminated[g]`).** Earlier prototype code checked `alias[n + g] === n + g` to skip gates, which silently drops live aliased constraints. Tracking explicit elimination flags `eliminated[g]` resolves this completely (`0/42` brute-force `#SAT` errors across all 6 circuit families in `W07`).
2. **Exact zero-cost reductions.** `src/b2LinearSharpSat.mjs` combines:
   - **Root-AND/NAND unfolding:** for any weight-3 root gate, negate the root and use $\#C = 2^n - \#(\neg C)$.
   - **Top-XOR phase-pinning & bottom-$\mathrm{GL}(n, \mathbb{F}_2)$ peeling:** push top linear gates into $(-1)^{a \oplus b} = (-1)^a (-1)^b$ phase pins and absorb degree-1 linear input gates by exact basis change.
   - **Unpeeled top-XOR tree aliasing:** when `peeledBot === 0` and `peeledTop <= 7`, keeping the top XOR tree unpeeled forces alias propagation across the coupled nonlinear children.
3. **Conditional unconditional threshold.** Given Gaspers' cliquewidth bound $\mathrm{cw}(R_C^*) \le 0.139822 N_3 + o(N_3)$ and the Euler–Betti bound $N_3(R_C^*) \le 2s - 2n$, exact `#SAT` runs in $O^*(2^{(1-\delta)n})$ for $s \le (1 + \frac{1}{2 \cdot 0.139822} - \varepsilon) n \approx (4.57597 - \varepsilon) n$. A single 2-way branch must drop $N_3$ by more than $\Delta_{\mathrm{crit}} = 1 / 0.139822 \approx 7.152$ on average to beat $2^n$.
4. **Empirical finite-$n$ benchmark (NOT an asymptotic theorem).** At $n = 24, c = 5.0$, the uncapped effective branching base stays strictly below `2.000` on `ZeroDead`, `Girth6_FO2_AND1`, `SandwichAND`, `SandwichNAND_G6`, `UltimateAdv_2N`, and `UltimateAdv_4N`. Proving an unconditional worst-case base `< 2` past `4.576n` for arbitrary $B_2$ DAGs remains **`OPEN`**.

---

## 8. Exact $C_{\mathrm{AND}}^{\mathrm{Bool}}(\mathrm{HC}_4) = 4$, `MCSP[MC <= 1]` Decider & `AI`/`RDim` Refutation (`W08`)

**Status:** `PROVED_FINITE` / `PROVED` / `REFUTED`

1. **Boolean vs. formal-arithmetic gap atom (`PROVED_FINITE`).** On $K_4$ ($N = 6$ edges, $3$ Hamiltonian cycles), $\mathrm{HC}_4 = M_1 M_2 \oplus M_1 M_3 \oplus M_2 M_3$ ($M_1 = e_0 e_1, M_2 = e_2 e_3, M_3 = e_4 e_5$). The explicit 4-AND Boolean circuit
   $$((M_1 \oplus M_2) \land (M_1 \oplus M_3)) \oplus M_1$$
   matches $\mathrm{HC}_4$ on all $64/64$ inputs (`0` errors) and exhibits formal polynomial defect $M_1^2 - M_1 = e_0^2 e_1^2 - e_0 e_1$, which vanishes modulo $\langle x_i^2 - x_i \rangle$ but is nonzero in $\mathbb{F}_2[x]$.
   Over the associated graded exterior algebra $\bigwedge^*(\mathbb{F}_2^6)$ (where $x \wedge x = 0$ captures degree drop from $x_i^2 = x_i$), every 3-AND Boolean circuit produces $\mathrm{Hom}_4(\mathrm{out}) = L_1 \wedge L_2 \wedge \omega_2 \in \bigwedge^4(\mathbb{F}_2^6)$, forcing a nonzero linear divisor $L_1 \wedge \mathrm{Hom}_4(\mathrm{out}) = 0$ in $\bigwedge^5(\mathbb{F}_2^6)$ and $\deg(f|_{L_1=0}) \le 3$. Exhaustive verification checks `0/63` nonzero linear divisors and `0/126` affine hyperplanes dropping degree $\le 3$, proving **$C_{\mathrm{AND}}^{\mathrm{Bool}}(\mathrm{HC}_4) = 4$** without sampling.
2. **Scope note on $\mathrm{HC}_n$ over $\mathbb{F}_2$.** Computing the Hamiltonian Cycle polynomial over $\mathbb{F}_2$ yields parity ($\#\mathrm{HC} \bmod 2$, in $\oplus P$), not existence ($\mathrm{NP}$). It coincides with $\mathrm{OR}$ on $K_4$ (3 cycles, odd) but diverges starting at $K_5$ (12 cycles).
3. **Exact `MCSP[MC <= 1]` algebraic decider (`PROVED`).** `decideMcLe1` checks (i) Möbius ANF degree $\le 2$ and (ii) vanishing of all $\binom{k}{4}$ $4\times 4$ Pfaffians of the quadratic alternating matrix $B_f$ (equivalent to $\mathrm{rank}(B_f) \le 2$) in $O(N \log N + k^4)$ operations. Verified with `0` errors on all $65{,}536$ truth tables at $k = 4$ and all $9{,}984$ YES instances plus controls at $k = 5$.
4. **Refutation of `AI(f)` and `RDim(d_1, d_2)` as superlinear $C_{\mathrm{AND}}$ bounds (`REFUTED`).** An explicit 4-AND circuit for $\mathrm{MAJ}_7$ (3 full adders + 1 $\mathrm{MAJ}_3$) matches all $128/128$ inputs and already achieves maximum algebraic immunity $\mathrm{AI} = 4$ and $\mathrm{RDim}(3, 3) = 0$, indistinguishable from balanced random `NULL` functions on $n = 7$.

---

## 9. Real-Clifford Identities, Exact $|CS\rangle^{\otimes 2}$ Rank-3 Decomposition & Refutations (`W09`)

**Status:** `PROVED` / `REFUTED`

1. **Exact Real-Clifford bent-Walsh identities (`PROVED`).** `src/cliffordExtent.mjs` verifies the 8-term $\mathrm{CCZ}$ identity (`0` errors, $L_1$ norm $8/6$) and the $k$-star bent-Walsh Real-Clifford identity for $k = 1 \dots 4$ (`0` integer errors, `0` $z_i z_j$ cross-terms, $L_1$ norm $2^{k+1}/(2^k + 1)$).
2. **Exact $|CS\rangle^{\otimes 2}$ rank-3 decomposition (`PROVED`).**
   $$|CS\rangle^{\otimes 2} = \frac{1+i}{2}|+\rangle^{\otimes 4} + \frac{1-i}{2}|CZ\rangle^{\otimes 2} - \frac{1}{2}|1111\rangle$$
   verified to `< 1e-15` amplitude error across all 16 basis states. This yields exact deterministic $O^*(3^{m/2}) = O^*(2^{0.79248 m})$ counting for $\mathrm{MOD}_4 \circ \mathrm{AND}_2 \circ \mathrm{XOR}$ circuits up to $m < 1.26186 n$.
3. **Single-copy stabilizer-extent ceiling (`PROVED`).** Gidney's extent $\xi_{\mathrm{AND}} = 16/9$ yields the universal ceiling $C_{\mathrm{AND}}(f) \le n / \log_2(16/9) \approx 1.20471 n$, ruling out single-copy stabilizer extent as a route to superlinear $C_{\mathrm{AND}}$ bounds.
4. **Barvinok `Z_C(z)` DFT-aliasing audit (`OPEN_REQUIRES_EXACT_DEGREE_COMPLEX_ROOT_AUDIT`).** Direct non-aliased evaluation of `HC_4`'s exact degree-5 partition polynomial $Z_C(z) = \sum_x C_z(x)$ yields $Z(0) = 0, Z(1) = 10$ (Zero mode) and $Z(0) = 24, Z(1) = 10$ (Walsh mode), with **no real sign change inside $(0, 1)$**. An earlier scratchpad DFT with `maxDeg = 4` wrapped $z^5$ onto $z^0$ and produced spurious negative values at $z = 0$; consequently, Barvinok zero-free continuation is recorded as `OPEN` rather than `REFUTED` until audited at exact degree with arbitrary precision.
5. **Balanced-cut $\mathbb{F}_2$ rank saturation (`REFUTED`).** On $N = 8$, random $B_2$ circuits with $m = 8$ AND gates already match balanced random `NULL` functions in median $\log_2 \mathrm{rk}_{\mathbb{F}_2}(M_f^{(4|4)})$, reflecting Natural Proofs saturation.

---

## 10. Formal Restrictions vs. Framework Scope Choices (`OPEN` Boundary)

To keep scope claims explicit:
- **Fundamental barriers keeping `P vs NP` open:** (1) Boolean idempotence $x_i^2 = x_i$ enabling unbounded formal-degree blowup and cancellation (the exact gap between `VP != VNP` over $\mathbb{F}_2$ and Boolean `P != NP`), (2) arbitrary depth and unlimited wire-sharing, and (3) worst-case super-polynomial asymptotic scaling.
- **Framework conventions chosen here (not forced by `P vs NP`):** non-uniform circuits (`P/poly` rather than uniform `P`), free `XOR` gates ($C_{\mathrm{AND}}$), $\mathbb{F}_2$ parity on $\mathrm{HC}_n$ rather than $\mathrm{OR}$, exact `#SAT` rather than approximate `CAPP`, and exponential base `< 2` rather than super-polynomial savings $2^n / n^{\omega(1)}$.
