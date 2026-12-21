/**
 * witnesses/W04_four_var_mc_dichotomy.mjs
 *
 * Theorem 4 (Complete 65,536 / 65,536 4-Variable Multiplicative Complexity Dichotomy):
 *   Over F_2^4 modulo affine functions (2,048 cosets):
 *     - MC = 0:     1 coset  (    32 functions)
 *     - MC = 1:    35 cosets ( 1,120 functions)
 *     - MC = 2:   988 cosets (31,616 functions)
 *     - MC = 3: 1,024 cosets (32,768 functions, constructively synthesized)
 *   And MC <= 2  <==>  deg(f) <= 3, with zero exceptions across all 65,536 functions.
 */

import { buildFourVarMcDichotomy } from '../src/mcBounds.mjs';

const { summary } = buildFourVarMcDichotomy();

console.log(
  JSON.stringify({
    id: 'W04_FOUR_VAR_MC_DICHOTOMY',
    claimType: 'PROVED_EXHAUSTIVE_CLASSIFICATION',
    status: summary.exact65536Complete ? 'VERIFIED' : 'FALSIFIED',
    ...summary,
  })
);
