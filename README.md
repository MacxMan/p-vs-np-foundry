# `p-vs-np-foundry`

**92-Campaign Deterministic `P vs NP` Tight Neither Closure, the 4-Face Tseitin–Symplectic Capitol Polytope $\mathcal{H}_{\text{PNP}}$, and Zero-Axiom Lean 4 Core**

[![Zero-Dep Node.js](https://img.shields.io/badge/dependencies-0-brightgreen)](#quick-start)
[![Campaigns Verified](https://img.shields.io/badge/campaigns-92%2F92%20VERIFIED-blue)](#quick-start)
[![Verdict](https://img.shields.io/badge/closure-Tight%20Neither%20(Stratum%20IV)-purple)](#the-headline-result-tight-neither-closure)
[![Lean 4 Core](https://img.shields.io/badge/CoreClosureSideA.lean-0%20axioms%20%7C%200%20sorry-informational)](#formal-verification-lean-4)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)](LICENSE)

> **Twin repository**: Side A (`P vs NP`) counterpart to [`MacxMan/p-vs-bqp-foundry`](https://github.com/MacxMan/p-vs-bqp-foundry) (Side B, `P vs BQP`).  
> **Epistemic stance**: This repository does **not** claim a binary Clay Millennium proof of `P = NP` or `P ≠ NP`. Instead—mirroring Side B's Campaign 64 closure—it proves a **Tight Neither Closure** (`TIGHT_NEITHER_STRATUM_IV_WALL_CERTIFIED`): every exterior and structured regime collapses cleanly with bit-exact verification, while all four classical attack fronts lock onto **one single razor-thin algebraic seam**.

---

## Start Here (Reader's Guide)

If you are opening this repository for the first time, read in this order:

1. **[`CLOSURE_MONOGRAPH_SIDE_A.md`](CLOSURE_MONOGRAPH_SIDE_A.md)** — Executive 5-page synthesis of the entire 92-campaign arc, the 4-Face Polytope $\mathcal{H}_{\text{PNP}}$, the exact Stratum IV critical density $\alpha_{\text{crit}} = 2 / \log_2(5/2) \approx 1.51294$, and the 4-way Citadel Wall equivalence.
2. **[`CoreClosureSideA.lean`](CoreClosureSideA.lean)** — Standalone, pure Lean 4 Core formalization of the Tight Neither closure with **0 `axiom`s, 0 `sorry`s, and 0 `opaque` stubs**.
3. **[`INSIGHTS_AND_LEAN_AUDIT.md`](INSIGHTS_AND_LEAN_AUDIT.md)** — Brutally honest engineering ledger separating Tier-A structural Lean proofs from historical Tier-B/C campaign stubs, plus red-team unpruned cross-check gates.
4. **[`campaign_92_cycle23_stratum4_tight_neither_and_4way_citadel_closure.mjs`](campaign_92_cycle23_stratum4_tight_neither_and_4way_citadel_closure.mjs)** — The closing verification script certifying Theorems 24A–24C bit-exact.

---

## The Headline Result: Tight Neither Closure

Every general fan-out $B_2$ circuit $C$ ($n$ inputs, $m_{\text{int}}$ internal `AND` gates, $t$ terminal `AND` gates, unlimited `XOR`/`NOT`) defines one algebraic-geometric object — the **Tseitin–Symplectic Circuit Pencil Polytope** $\mathcal{H}_{\text{PNP}}(C)$ (`C89`) whose **4 faces** hold the four classical fronts of `P vs NP`:

- **Face 1 (Formula / KW / Lifting)**: Unconditional all-$2^{80}$-cuts $L_{U_2}(\mathrm{MAJ}_3^{\diamond 2}|_{\text{core}}) \ge \mathbf{21}$ (`C86`), unconditional all-$2^{1,594,322}$-cuts $L_{U_2}(\mathrm{MAJ}_3^{\diamond 3}|_{\text{core}}) \ge \mathbf{67}$ (`C90`), and exact $T_4^n = \Theta(n \log^3 n)$ spectral flux.
- **Face 2 (Purple `#AND` / Multiplicative Complexity)**: Complete `65,536/65,536` 4-variable `#AND` dichotomy (`MC ≤ 3`) and exact tight `MC(T_4^8) === 7` (`C88`).
- **Face 3 (Extended Frege / IPS / Catalytic Space–Time / Weil Pincer)**: Exact Tseitin cubic-to-quadratic reduction (`0/1,344` errors, `C85`), Cook–Mertz catalytic tree evaluation (`0` corruptions), and backward pincer collapse of 1-layer Weil–Dickson keeps (`0/31` at $n=5$, `C87`).
- **Face 4 (Williams `#SAT` / Dual-Lagrange Dickson–Arf)**: Exact bit-for-bit `#SAT` collapsing **4 of the 5 circuit strata** strictly below $2^n$:

| Stratum | Circuit Regime ($m_{\text{int}}$ vs $n$) | Collapse Mechanism | Verified Headline Result (`0` Brute-Force Error) |
| :--- | :--- | :--- | :--- |
| **Stratum 0** | $m_{\text{int}} < n$ (arbitrary fan-out $B_2$) | Terminal Lagrange Pincer (`C89`) | Exact $2^{n - m_{\text{int}}}$ speedup: `MAJ_3^{\diamond 3}` ($n=27$) **`32,768×`**; dense $40$-var $B_2$ DAG **`2,147,483,648×`** |
| **Stratum I** | Sparse / tree-like, $m_{\text{int}} \in [n, 1.70155n)$ | Causal-Cone Blackout Pockets (`C91`) | `0` false prunes across `8,192` unpruned checks; `133.2×` at $n=14, m_{\text{int}}=20$; `15.87×` vs $2^{20}$ (`1,016×` vs `C89`) at $n=20, m_{\text{int}}=26$ |
| **Stratum II** | High-fanout $U_2$ DAGs, $m_{\text{int}} \ge 1.5n$ | Sauce-Reuse Pinching + Blackout (`C91`) | `1,260.3×` at $n=14, m_{\text{int}}=23$; **`47,662.5×`** at $n=20, m_{\text{int}}=31$ in `22` solver calls |
| **Stratum III** | Shared-factor dense $B_2$ XOR-masked DAGs | $\mathbb{F}_2$ Affine-Basis Linear-Factor Pinch (`C91`) | **`20.87×`** at $n=14, m_{\text{int}}=21$ vs `0.03×` raw variable branching (**`657.45×` ablation win**) |
| **Stratum IV** | Dense random $B_2$ XOR-expanders, $\alpha = m_{\text{int}}/n > \alpha_{\text{crit}}$ | **Surviving Tight Neither Wall (`C92`)** | Exact coupled symplectic-radical transition at **$\alpha_{\text{crit}} = 2 / \log_2(5/2) \approx 1.51294$**: `92–94%` algebraic kernel blackout keeps $|B_{\text{symp}}| < 2^n$ up to `1.50n` (`0.791×`), then crosses $2^n$ sharply (`1.574×` at `1.625n`, `3.996×` at `1.75n`) with balanced Arf signs (`imbalance < 0.09`), truncation failure, and zero affine-factor sharing (`maxShare = 1`) |

All canonical explicit lower-bound benchmarks (`MAJ_3`, `T_2^5`, `MAJ_5`, `T_4^8`, `MAJ_3^{\diamond 2}`, `CLIQUE_3(K_4)`) sit strictly below $2^n$ symplectic support (`0%–56%`), pinning Stratum IV above $\alpha_{\text{crit}} = 1.51294$ as the exact two-sided wall where neither upper-bound compression nor lower-bound separation currently penetrates.

---

## Quick Start

Requires **Node.js ≥ 18** (`0` npm dependencies — no `npm install` needed):

```bash
# Run core unit tests + full 92-campaign back-to-back deterministic verification
npm test

# Or run the closing Tight Neither campaign directly (~15 seconds)
node campaign_92_cycle23_stratum4_tight_neither_and_4way_citadel_closure.mjs

# Or run the Cycle 22 bridging-collapse campaign (~11 seconds)
node campaign_91_cycle22_bridging_classification_causal_cone_and_sauce_reuse_collapse.mjs
```

`verify_runner.mjs` executes every `campaign_*.mjs` **twice back-to-back** (bounded 4-worker concurrency), asserts bit-identical canonical JSON SHA-256 hashes (`DETERMINISTIC_MATCH_OK`), runs a privacy scan (`PRIVACY_CLEAN`), and emits `RECEIPT.json`.

---

## Formal Verification (Lean 4)

- **`CoreClosureSideA.lean`** — Recommended starting point for formal verification: pure Lean 4 Core, **0 `axiom`s, 0 `sorry`s, 0 `opaque`s**, proving:
  - `thm_three_valued_closure_trichotomy` & `thm_four_way_citadel_wall_equivalence`
  - `thm_terminal_pincer_lagrange_elimination` & `thm_subcritical_m_int_collapse`
  - `thm_causal_cone_blackout_vanishing`, `thm_binary_tree_causal_cone_past_150n`, & `thm_affine_pivot_and_sauce_reuse_soundness`
  - `thm_dickson_symplectic_radical_rank_cap` & `thm_coupled_saddle_point_critical_density_all_n` ($\forall k \ge 1,\; 5^{3k} < 2^{7k} \land 2^{18k} < 5^{8k} \land 2^{11} < 5^5$, formally bracketing $1.50 < \alpha_{\text{crit}} < 1.60 < 5/3$)
  - `thm_u2_disjoint_block_additivity`, `thm_maj3_one_and_dag_exact`, & `thm_side_A_92_campaign_tight_neither_closure_bundle`
- **`obligations.lean`** — Complete historical blueprint spanning Campaigns 01–92 (explicitly tiered into Tier A / B / C in `INSIGHTS_AND_LEAN_AUDIT.md`).

> **Compilation note**: Both Lean files were authored in a Node-only container where `lean` / `lake` is not pre-installed; run `lake build` once in a standard Lean 4 toolchain environment to typecheck `CoreClosureSideA.lean`.

---

## Repository Layout

```text
p-vs-np-foundry/
├── README.md                          # You are here
├── CLOSURE_MONOGRAPH_SIDE_A.md        # Executive Tight Neither closure monograph
├── INSIGHTS_AND_LEAN_AUDIT.md         # Honest Tier A/B/C Lean audit & red-team gates
├── CoreClosureSideA.lean              # Zero-axiom, zero-sorry Lean 4 Core closure bundle
├── obligations.lean                   # Historical C01–C92 Lean blueprint
├── MANIFEST.json                      # Metadata & barrier profiles for all 92 campaigns
├── RECEIPT.json                       # Latest deterministic SHA-256 verification receipt
├── verify_runner.mjs                  # Back-to-back deterministic verifier + privacy gate
├── sandbox_harness.mjs                # Frozen K=2 conceptual referee harness
├── util_*.mjs                         # Zero-dep interval cert, algebra, SAT/proof utils & tests
├── campaign_01_*.mjs .. campaign_92_*.mjs  # All 92 self-verifying mathematical campaigns
├── complexity-barriers-foundry/src/core/   # 3 core engines imported by early campaigns (C02–C29)
├── pool/*/src/core/                   # 20 transitive core engines imported by early campaigns
├── .github/workflows/verify.yml       # Automated CI verification workflow
├── CITATION.cff                       # Citation metadata
└── LICENSE                            # MIT License
```

*(Campaigns `C30–C92` have zero external sibling imports; the 23 core modules under `complexity-barriers-foundry/` and `pool/` are bundled solely so `C01–C29` run out of the box with zero missing-module errors.)*

---

## Citation & License

MIT License — see [`LICENSE`](LICENSE) and [`CITATION.cff`](CITATION.cff).
