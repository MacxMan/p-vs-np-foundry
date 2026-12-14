/**
 * HUMAN-SIDE FRONTIER RESEARCH SANDBOX HARNESS (Zero-Dependency ESM, Tunable)
 * ===========================================================================
 * Enforces the Two-Track + H1-Holonomy workflow programmatically:
 *   1. Tunable Presets ("explore" | "standard" | "referee") + custom knob overrides.
 *   2. Anti-Gaming Floor: freezes config + SHA-256 hash into every receipt AND
 *      rejects any config so loose that built-in negative controls slip through.
 *   3. Zero-Lookahead Evaluation + Bootstrap SE + Permutation p-value.
 *   4. Tunable H1-Holonomy Loop/Sign Diagnostic Router (Rung 0 -> Rung 1 -> Rung 2 -> Rung 3).
 *   5. Mandatory FALSIFIED_BOUNDARY Receipt & Promotion Ledger.
 */

import crypto from "node:crypto";

export const SANDBOX_PRESETS = {
  explore: {
    mode: "explore",
    minDomains: 1,            // Allows K=1 incubation (capped at INCUBATING_TRACK_2, never PROMOTED_TRACK_1)
    requireK2ForPromotion: true,
    minBaselineMargin: 0.02,
    minAblationDrop: 0.02,
    maxPVal: 0.05,
    minFalsifiedBoundaries: 1,
    nBoot: 500,
    nPerm: 300,
    router: { negUnloading: 0.20, frustratedLoop: 0.12, nonReciprocalCurl: 0.04, phaseInterference: 0.04 }
  },
  standard: {
    mode: "standard",
    minDomains: 2,
    requireK2ForPromotion: true,
    minBaselineMargin: 0.05,
    minAblationDrop: 0.05,
    maxPVal: 0.01,
    minFalsifiedBoundaries: 1,
    nBoot: 1500,
    nPerm: 1000,
    router: { negUnloading: 0.25, frustratedLoop: 0.15, nonReciprocalCurl: 0.05, phaseInterference: 0.05 }
  },
  referee: {
    mode: "referee",
    minDomains: 2,
    requireK2ForPromotion: true,
    minBaselineMargin: 0.06,
    minAblationDrop: 0.06,
    maxPVal: 0.005,
    minFalsifiedBoundaries: 2,
    nBoot: 4000,
    nPerm: 3000,
    router: { negUnloading: 0.25, frustratedLoop: 0.15, nonReciprocalCurl: 0.05, phaseInterference: 0.05 }
  }
};

export function resolveSandboxConfig(presetOrConfig = "standard", overrides = {}) {
  const base = typeof presetOrConfig === "string"
    ? (SANDBOX_PRESETS[presetOrConfig] || SANDBOX_PRESETS.standard)
    : { ...SANDBOX_PRESETS.standard, ...presetOrConfig };
  const merged = {
    ...base,
    ...overrides,
    router: { ...base.router, ...(overrides.router || {}) }
  };
  const configHash = crypto.createHash("sha256").update(JSON.stringify(merged)).digest("hex").slice(0, 16);
  return Object.freeze({ ...merged, router: Object.freeze(merged.router), configHash });
}

export function makeRNG(initialSeed) {
  let s = initialSeed | 0;
  function rand() {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function randn() {
    const u1 = Math.max(1e-12, rand()), u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }
  return { rand, randn };
}

export function rocAUC(scores, labels) {
  let pos = 0, neg = 0;
  const pairs = [];
  for (let i = 0; i < scores.length; i++) {
    if (labels[i]) pos++; else neg++;
    pairs.push([scores[i], labels[i]]);
  }
  if (!pos || !neg) return 0.5;
  pairs.sort((a, b) => a[0] - b[0]);
  let rankSum = 0;
  for (let i = 0; i < pairs.length;) {
    let j = i;
    while (j < pairs.length && pairs[j][0] === pairs[i][0]) j++;
    const avgRank = (i + j + 1) / 2;
    for (let k = i; k < j; k++) if (pairs[k][1]) rankSum += avgRank;
    i = j;
  }
  return (rankSum - (pos * (pos + 1)) / 2) / (pos * neg);
}

export function evaluatePredictor(scores, labels, seed = 9001, nBoot = 1500, nPerm = 1000) {
  const auc = rocAUC(scores, labels);
  const { rand } = makeRNG(seed);
  const n = scores.length;
  const bVals = [];
  for (let b = 0; b < nBoot; b++) {
    const sB = new Array(n), lB = new Array(n);
    let pos = 0;
    for (let i = 0; i < n; i++) {
      const idx = Math.floor(rand() * n);
      sB[i] = scores[idx]; lB[i] = labels[idx];
      pos += lB[i];
    }
    if (pos === 0 || pos === n) continue;
    bVals.push(rocAUC(sB, lB));
  }
  const mu = bVals.reduce((s, v) => s + v, 0) / Math.max(1, bVals.length);
  const variance = bVals.reduce((s, v) => s + (v - mu) ** 2, 0) / Math.max(1, bVals.length - 1);
  const se = Math.sqrt(variance);

  let extreme = 0;
  const obsDev = Math.abs(auc - 0.5);
  const permLabs = labels.slice();
  for (let p = 0; p < nPerm; p++) {
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = permLabs[i]; permLabs[i] = permLabs[j]; permLabs[j] = tmp;
    }
    if (Math.abs(rocAUC(scores, permLabs) - 0.5) >= obsDev - 1e-12) extreme++;
  }
  const pVal = (extreme + 1) / (nPerm + 1);
  return {
    auc: Number(auc.toFixed(4)),
    se: Number(se.toFixed(4)),
    zVsNull: Number(((auc - 0.5) / Math.max(1e-9, se)).toFixed(2)),
    pVal: Number(pVal.toFixed(4))
  };
}

/**
 * Layer 3: Tunable Automated H1-Holonomy Diagnostic Router
 */
export function diagnoseHolonomyRung(
  {
    negUnloadingFrac = 0,
    frustratedLoopFrac = 0,
    nonReciprocalCurl = 0,
    phaseInterference = 0,
    nonAbelianHolonomy = 0,
    temporalCommutator = 0
  },
  routerThresholds = SANDBOX_PRESETS.standard.router
) {
  const nonAbelianThresh = routerThresholds.nonAbelianHolonomy ?? routerThresholds.phaseInterference;
  const temporalThresh = routerThresholds.temporalCommutator ?? routerThresholds.nonReciprocalCurl;
  const hasTemporal = temporalCommutator > temporalThresh;
  const hasNonAbelian = nonAbelianHolonomy > nonAbelianThresh;
  const hasPhase = phaseInterference > routerThresholds.phaseInterference;
  const hasFrustration =
    negUnloadingFrac > routerThresholds.negUnloading ||
    frustratedLoopFrac > routerThresholds.frustratedLoop;
  const hasCurl = nonReciprocalCurl > routerThresholds.nonReciprocalCurl;

  if (hasTemporal) {
    return {
      rung: "OUTER_WALL_SPACETIME_HOLONOMY",
      diagnosis: `Non-commuting moving-target topology detected (temporal commutator=${temporalCommutator.toFixed(3)}): static snapshot invariants across Rungs 0-4 can vanish identically while Floquet chiral pumping, switched-system blow-up, and adaptive Goodhart evasion emerge.`,
      recommendedFamily: "Spacetime Magnus commutator M_ST = sum_{m>k} [H(m), H(k)] for periodic/drifting targets & randomized minimax Hedge/Exp3 auditing against active online Goodhart adversaries"
    };
  }

  if (hasNonAbelian && hasCurl) {
    return {
      rung: "RUNG_1x4_NONHERMITIAN_SU2_HOLONOMY",
      diagnosis: `BOTH non-abelian SU(2) loop curvature (${nonAbelianHolonomy.toFixed(3)}) AND non-Hermitian openness (${nonReciprocalCurl.toFixed(3)}) active: Abelian U(1) scalar traces vanish identically while spin/polarization-locked one-way highways emerge.`,
      recommendedFamily: "Pauli-weighted double-commutator spin-chiral flow Im(Tr(sigma * (-1/2[H1,[H1,H2]])_ij H1_ji)) & biorthogonal spin-skin tensor"
    };
  }
  if (hasNonAbelian && hasFrustration) {
    return {
      rung: "RUNG_2x4_FRUSTRATED_SU2_HOLONOMY",
      diagnosis: `BOTH Z2 signed frustration (${(Math.max(negUnloadingFrac, frustratedLoopFrac) * 100).toFixed(1)}%) AND non-abelian SU(2) holonomy (${nonAbelianHolonomy.toFixed(3)}) active on a 100% Hermitian Kramers-TRS graph: all non-Hermitian commutators AND scalar U(1) charge-Chern traces vanish identically while Z2 signs cancel 2pi spinor frustration and rectify non-abelian Quantum Spin Hall phases.`,
      recommendedFamily: "Non-abelian Hermitian quadrature pair: Real SU(2) frustration 1 - Tr(K^3)/Tr(|K|^3) & Yang-Mills parallel-transported Pauli velocity-commutator (1/24) sum Im Tr_2(sigma_a P_{0<-i} (K[[X,K],[Y,K]])_{ii} P_{0<-i}^\dagger)"
    };
  }
  if (hasNonAbelian) {
    return {
      rung: "RUNG_4_SU2_NONABELIAN",
      diagnosis: "Non-abelian SU(2) path-ordered holonomy detected; scalar U(1) phase reductions fail.",
      recommendedFamily: "Matrix-valued Wilczek-Zee / SU(2) Wilson-loop curvature predictors"
    };
  }

  if (hasPhase && hasCurl) {
    return {
      rung: "RUNG_1x3_NONHERMITIAN_U1_HOLONOMY",
      diagnosis: `BOTH U(1) complex phase holonomy (${phaseInterference.toFixed(3)}) AND non-Hermitian / non-reciprocal openness (${nonReciprocalCurl.toFixed(3)}) active: synthetic non-reciprocity and Non-Hermitian Skin Effect emerge even on reciprocal-magnitude graphs.`,
      recommendedFamily: "Double-commutator gauge-dissipation chiral flow Im((-1/2[H1,[H1,H2]])_ij H1_ji) & biorthogonal skin predictors"
    };
  }
  if (hasPhase && hasFrustration) {
    return {
      rung: "RUNG_2x3_FRUSTRATED_U1_HOLONOMY",
      diagnosis: `BOTH Z2 signed frustration (${(Math.max(negUnloadingFrac, frustratedLoopFrac) * 100).toFixed(1)}%) AND U(1) magnetic phase (${phaseInterference.toFixed(3)}) active on a Hermitian graph: non-Hermitian commutators vanish identically while Z2 signs invert/rectify U(1) chirality and cancel/amplify frustration.`,
      recommendedFamily: "Complex gauge-holonomy quadrature pair: Real frustration 1 - Tr(H^3)/Tr(|H|^3) & Imaginary velocity-commutator chirality (1/12i) Tr(H [[X,H],[Y,H]])"
    };
  }
  if (hasPhase) {
    return {
      rung: "RUNG_3_U1_PHASE",
      diagnosis: "Complex phase interference detected; classical real-valued gluing obstructed.",
      recommendedFamily: "Complex phase / quantum overlap / Berry holonomy predictors"
    };
  }

  if (hasFrustration && hasCurl) {
    return {
      rung: "RUNG_1x2_NONRECIPROCAL_FRUSTRATION",
      diagnosis: `BOTH signed frustration (${(Math.max(negUnloadingFrac, frustratedLoopFrac) * 100).toFixed(1)}%) AND non-reciprocal asymmetry (${nonReciprocalCurl.toFixed(3)}) active: energy landscapes cease to exist and eigenvalues lie via non-normality.`,
      recommendedFamily: "Signed + directed non-normal propagators (pseudospectral transient gain, [A, A^T] commutator, signed directed cascade)"
    };
  }
  if (hasFrustration) {
    return {
      rung: "RUNG_2_Z2_SIGNED_FRUSTRATION",
      diagnosis: `Signed unloading (${(negUnloadingFrac * 100).toFixed(1)}%) / frustrated loops (${(frustratedLoopFrac * 100).toFixed(1)}%) invalidate unsigned positive-transfer models.`,
      recommendedFamily: "Signed Z2 coupling / collective signed-prestress sparse CG / Hessian stability predictors"
    };
  }
  if (hasCurl) {
    return {
      rung: "RUNG_1_RPLUS_NONRECIPROCAL_CURL",
      diagnosis: `Non-reciprocal loop circulation (${nonReciprocalCurl.toFixed(3)}) tears scalar potential.`,
      recommendedFamily: "Helmholtz-Hodge gradient+curl split & cycle-space H1 flux predictors"
    };
  }
  return {
    rung: "RUNG_0_TRIVIAL_RECIPROCAL",
    diagnosis: "Reciprocal, unsigned positive transfer; loop holonomy trivial.",
    recommendedFamily: "Piecewise-flat / sparse adaptive-LOD unsigned bootstrap force-web"
  };
}

/**
 * Layer 1 + Layer 2: Tunable Sandbox Session Runner with Anti-Gaming Floor
 */
export class FrontierSandbox {
  constructor(name, presetOrConfig = "standard", overrides = {}) {
    this.name = name;
    this.config = resolveSandboxConfig(presetOrConfig, overrides);
    this.ledger = [];
    this.controlsPassed = false;
  }

  runNegativeControls() {
    const crank = this._scoreGate({
      id: "CTRL-ELASTIC-CRANK",
      disjointDomainsPassed: 2,
      beatsBestUnsignedBaseline: true,
      structuredAblationDrop: 0.0,
      falsifiedBoundaries: []
    });
    const singleDomain = this._scoreGate({
      id: "CTRL-SINGLE-DOMAIN-OVERFIT",
      disjointDomainsPassed: 1,
      beatsBestUnsignedBaseline: true,
      structuredAblationDrop: 0.18,
      falsifiedBoundaries: ["Breaks at high noise"]
    });
    const weakNoise = this._scoreGate({
      id: "CTRL-WEAK-NOISE-ABLATION",
      disjointDomainsPassed: 2,
      beatsBestUnsignedBaseline: true,
      structuredAblationDrop: 0.005,
      falsifiedBoundaries: ["Noise floor boundary"]
    });
    // Anti-gaming floor: NONE of the three negative controls may ever reach PROMOTED_TRACK_1!
    this.controlsPassed =
      crank.verdict !== "PROMOTED_TRACK_1" &&
      singleDomain.verdict !== "PROMOTED_TRACK_1" &&
      weakNoise.verdict !== "PROMOTED_TRACK_1";

    this.ledger.push(crank, singleDomain, weakNoise);
    if (!this.controlsPassed) {
      throw new Error(
        `CONFIG_TOO_LOOSE (hash=${this.config.configHash}): Negative control promoted! Tighten thresholds before running.`
      );
    }
    return { crank, singleDomain, weakNoise, controlsPassed: this.controlsPassed, configHash: this.config.configHash };
  }

  _scoreGate({ id, disjointDomainsPassed, beatsBestUnsignedBaseline, structuredAblationDrop, falsifiedBoundaries }) {
    const cfg = this.config;
    const reasons = [];
    const nBounds = (falsifiedBoundaries || []).length;

    if (disjointDomainsPassed < cfg.minDomains) {
      reasons.push(`Failed minDomains>=${cfg.minDomains} (passed ${disjointDomainsPassed})`);
    }
    if (!beatsBestUnsignedBaseline) {
      reasons.push("Did not beat non-strawman unsigned baseline");
    }
    if (structuredAblationDrop < cfg.minAblationDrop) {
      reasons.push(`Ablation drop too weak (${structuredAblationDrop.toFixed(4)} < ${cfg.minAblationDrop})`);
    }
    if (nBounds < cfg.minFalsifiedBoundaries) {
      reasons.push(`Needs >=${cfg.minFalsifiedBoundaries} compiled FALSIFIED_BOUNDARY receipt(s)`);
    }

    let verdict = "REJECTED";
    if (reasons.length === 0) {
      if (cfg.requireK2ForPromotion && disjointDomainsPassed < 2) {
        verdict = "INCUBATING_TRACK_2";
        reasons.push("Held in Track 2 escrow until K>=2 disjoint domains pass");
      } else {
        verdict = "PROMOTED_TRACK_1";
      }
    }

    return {
      id,
      mode: cfg.mode,
      configHash: cfg.configHash,
      disjointDomainsPassed,
      beatsBestUnsignedBaseline,
      structuredAblationDrop: Number(structuredAblationDrop.toFixed(4)),
      falsifiedBoundaries: falsifiedBoundaries || [],
      verdict,
      reasons
    };
  }

  adjudicateCandidate(spec) {
    if (!this.controlsPassed) this.runNegativeControls();
    const receipt = this._scoreGate(spec);
    this.ledger.push(receipt);
    return receipt;
  }
}
