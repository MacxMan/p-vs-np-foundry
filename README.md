# p-vs-np-foundry (v2.0.0)

Clean-slate, zero-dependency Node.js repository of exact executable proofs, lower bounds, and `#SAT` algorithms for Boolean circuits over $B_2 = \{\mathrm{AND}, \mathrm{XOR}, 1\}$.

> **Legacy v1 preservation:** The original v1 release remains intact on `main` (`be67808`) so existing links stay valid. Branch `v2.0.0` replaces the 92 legacy campaign scripts and Lean files with a minimal, auditable core where every proved claim has a logical proof in `docs/MONOGRAPH_V2.md` and an independent deterministic witness in `witnesses/`.

## What Is Proved in v2.0.0

| Witness | Result | Status |
|---|---|---|
| `W01_dual_lagrange_identity.mjs` | Exact identity $\sum_\ell \|B_{\mathrm{symp}}(C_\ell)\| = \sum_\lambda 2^{2r(\lambda)}$ (10/10 exact `BigInt` checks) + multi-seed 4.6×–5.8× gap decomposition & sparsity refutation | `VERIFIED` |
| `W02_tsre_and_tsre_or.mjs` | Exact TSRE, TSRE-OR & cross-domain Quadric-Portal `#SAT` (0 brute-force errors across $n \in \{6,8,10,12\}$ and structured circuits incl. `CLIQUE_3(K_5)`) | `VERIFIED` |
| `W03_maj3_formula_bounds.mjs` | Full 81×81 `2241/140` dual audit, true unpruned `covPair = 4` DP, refutation of legacy tensor claim `2241/35`, self-contained $\mathrm{MAJ}_3^{\circ 3} \ge 54$, and rescued $\ge 67$ | `VERIFIED` |
| `W04_four_var_mc_dichotomy.mjs` | Exhaustive 65,536 / 65,536 4-var MC classification (`MC <= 2 <=> deg <= 3`, 1,024/1,024 constructive `MC = 3`) | `VERIFIED` |
| `W05_mc_ph_and_det3.mjs` | Fan-out-immune $\mathrm{MC}_{\mathrm{PH}+}$ (2,048/2,048 exact on 4-var) & unconditional 2-step $\mathrm{MC}(\mathrm{DET}_3(\mathbb{F}_2)) \ge 5$ (beats $\deg - 1 = 2$ by $+3$) | `VERIFIED` |
| `W06_complexity_scale_chain.mjs` | Exhaustively checked `MAJ_3^{o d}` refutation of `Face 1 <=> Stratum IV`, Williams `#SAT`/CAPP regime table, & honest implication matrix | `VERIFIED` |

## Layout

- `src/` — Zero-dependency mathematical libraries (`bits`, `circuits`, `dicksonArf`, `tsre`, `quadricPortal`, `mcBounds`, `maj3Formula`, `scaleChain`, `verifier`, plus `core/intervalCert` and byte-identical `core/sandboxHarness`).
- `witnesses/` — 6 self-contained, deterministic theorem witnesses (`W01`–`W06`).
- `tests/` — Unit, adversarial, matched-null, and verifier tests.
- `docs/MONOGRAPH_V2.md` — Complete logical proofs and explicit scope boundaries.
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
