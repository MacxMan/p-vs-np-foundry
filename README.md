# p-vs-np-foundry (v2.2.0)

Clean-slate, zero-dependency Node.js repository of exact executable proofs, lower bounds, refutations, and `#SAT` algorithms for Boolean circuits over $B_2 = \{\mathrm{AND}, \mathrm{XOR}, 1\}$.

> **Status:** `P vs NP` remains **`OPEN`**. Every result in this repository carries an explicit proof-status tag distinguishing proved theorems, finite-n exhaustive proofs, literature-conditional bounds, empirical benchmarks, refutations, and open bridges.
>
> **Legacy v1 preservation:** The original v1 release remains intact on `main` (`be67808`) so existing links stay valid. Branch `v2.0.0` (now `v2.2.0`) replaces the 92 legacy campaign scripts and Lean files with a minimal, auditable core where every claim has a logical proof or explicit scope boundary in `docs/MONOGRAPH_V2.md` and an independent deterministic witness in `witnesses/`.

## Proof-Status Registry (v2.2.0)

| Witness | Result | Proof Status |
|---|---|---|
| `W01_dual_lagrange_identity.mjs` | Exact identity $\sum_\ell \|B_{\mathrm{symp}}(C_\ell)\| = \sum_\lambda 2^{2r(\lambda)}$ (10/10 exact `BigInt` checks) + gap decomposition & sparsity refutation | `PROVED` / `REFUTED` |
| `W02_tsre_and_tsre_or.mjs` | Exact TSRE, TSRE-OR (`n=16 → 0.031×`, exp `0.687`), TSRE-Hybrid (`CLIQUE_3(K_5)` `155×`, `2sat_10_20` `227,686×`), adversary checks & Quadric-Portal shootout | `PROVED_ALGORITHM` + `EMPIRICAL_BENCHMARK` |
| `W03_maj3_formula_bounds.mjs` | Full 81×81 `2241/140` dual audit, exact `covPair` ($a+b\le 9$), zero-import `cov2(12,9) ≤ 48` & $\mathrm{MAJ}_3^{\circ 3} \ge 60$, exact 3-block convolution (`8·N_3`), `2241/35` refutation & rescued `≥ 67` | `PROVED_BOUND` / `REFUTED` |
| `W04_four_var_mc_dichotomy.mjs` | Exhaustive 65,536 / 65,536 4-var MC classification (`MC <= 2 <=> deg <= 3`, 1,024/1,024 constructive `MC = 3`) | `PROVED_FINITE` |
| `W05_mc_ph_and_det3.mjs` | Fan-out-immune $\mathrm{MC}_{\mathrm{PH}+}$ (2,048/2,048 exact on 4-var), Lefschetz wedge kernel (`kerDim=1`), `flat_3 ≤ 2m-1` audit & unconditional **$\mathrm{MC}(\mathrm{DET}_3(\mathbb{F}_2)) \ge 6$** | `PROVED` |
| `W06_complexity_scale_chain.mjs` | Exhaustively checked `MAJ_3^{o d}` refutation of `Face 1 <=> Stratum IV`, Williams `#SAT`/CAPP regime table, & honest implication matrix | `REFUTED` / `OPEN` |
| `W07_b2_linear_sharp_sat.mjs` | Bug-free `eliminated[g]` propagation, root-AND/NAND unfolding, top-XOR/bottom-GL peeling, unpeeled top-XOR tree aliasing (`0/42` brute-force errors), Gaspers threshold `4.576n` (`cw <= 0.139822 N_3`), & `n=24, c=5.0` uncapped benchmark | `PROVED_REDUCTIONS` / `PROVED_CONDITIONAL` / `EMPIRICAL_BENCHMARK` |
| `W08_exterior_hc4_and_mcsp.mjs` | Exact zero-sampling proof **`C_AND^{Bool}(HC_4) = 4`** (`0/63` $\Lambda^5$ divisors, `0/126` affine drops), exterior invariants on `HC_4`/`MAJ_7`/`Perm_3`/`HC_5` (`divDim=0`), exact $O(N\log N + k^4)$ `MCSP[MC <= 1]` decider (`0` errors on all 65,536 `k=4` TTs & `9,984` `k=5` YES), & 4-AND `MAJ_7` `AI`/`RDim` refutation | `PROVED_FINITE` / `PROVED` / `REFUTED` |
| `W09_clifford_identities_and_refutations.mjs` | Exact 8-term `CCZ` & `k`-star bent-Walsh Real-Clifford identities (`k=1..4`, zero `z_i z_j` cross-terms), exact analytical **`\|CS>^{\otimes 2}` rank-3** decomposition (`maxErr < 1e-15`), Gidney stabilizer-extent ceiling `1.2047 n`, non-aliased Barvinok `Z_C(z)` audit on `HC_4` (corrects DFT `maxDeg=4` aliasing), & balanced-cut $\mathbb{F}_2$ rank saturation refutation | `PROVED` / `OPEN` / `REFUTED` |

## Layout

- `src/` — Zero-dependency mathematical libraries (`bits`, `circuits`, `dicksonArf`, `tsre`, `quadricPortal`, `mcBounds`, `maj3Formula`, `scaleChain`, `b2LinearSharpSat`, `exteriorHcAndMcsp`, `cliffordExtent`, `verifier`, plus `core/intervalCert` and byte-identical `core/sandboxHarness`).
- `witnesses/` — 9 self-contained, deterministic theorem witnesses (`W01`–`W09`).
- `tests/` — Unit, adversarial, matched-null, and verifier tests.
- `docs/MONOGRAPH_V2.md` — Complete logical proofs, refutations, formal barriers vs. framework conventions, and explicit open boundaries.
- `verify_runner.mjs` — cwd-independent deterministic verifier with `--write-receipt` and `--check-receipt`.

## Usage

Requires Node.js >= 20 (zero npm dependencies).

```bash
npm test              # Read-only unit, adversarial, null, and verifier tests
npm run verify:quiet  # Back-to-back deterministic suite + receipt parity + privacy gate
```

To regenerate `RECEIPT.json` after an intentional change:

```bash
npm run verify:write
```

## License

MIT — see `LICENSE`.
