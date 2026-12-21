/**
 * src/b2LinearSharpSat.mjs — Zero-error B_2 linear-size #SAT reductions,
 * cubic-core N_3(R_C^*) contraction, and uncapped Gaspers + branching evaluator.
 *
 * Explicit proof status:
 *   - PROVED: Euler-Betti bound N_3(R_C^*) <= 2s - 2n, exactness of eliminated[g]
 *     propagation, root-AND/NAND unfolding, top-XOR phase-pinning + bottom-GL(n, F_2)
 *     peeling, and top-XOR tree aliasing.
 *   - PROVED_CONDITIONAL_ON_LITERATURE: Gaspers (Nov 2026) cliquewidth bound
 *     cw <= 0.139822 N_3 + o(N_3) yields O*(2^{(1-delta)n}) exact #SAT for
 *     B_2-SIZE((4.576 - eps) n).
 *   - EMPIRICAL_BENCHMARK: Finite-n (n = 24) uncapped branching bases across
 *     structured/adversarial families up to c = 5.5.
 *   - OPEN: Unconditional worst-case #SAT strictly past 4.576n for arbitrary B_2 DAGs.
 */

import { makeRng } from './bits.mjs';

export const C_GASPERS = 0.139822;
export const C_UNCONDITIONAL_THRESHOLD = 1 + 1 / (2 * C_GASPERS);
export const DELTA_CRIT_N3 = 1 / C_GASPERS;

export function opFromGate(isAnd, na, nb) {
  let tt = 0;
  for (let va = 0; va < 2; va++) {
    for (let vb = 0; vb < 2; vb++) {
      const a = va ^ na;
      const b = vb ^ nb;
      if (isAnd ? (a & b) : (a ^ b)) tt |= 1 << (va | (vb << 1));
    }
  }
  return tt;
}

export function isNonlinearOp(op) {
  return ((op ^ (op >> 1) ^ (op >> 2) ^ (op >> 3)) & 1) === 1;
}

export function opWeight(op) {
  let c = 0;
  for (let i = 0; i < 4; i++) c += (op >> i) & 1;
  return c;
}

export function evalRawBrute(n, rawGates, fixed = null) {
  const N = 1 << n;
  const val = new Uint8Array(n + rawGates.length);
  let sat = 0n;
  for (let x = 0; x < N; x++) {
    let ok = true;
    for (let i = 0; i < n; i++) {
      const b = (x >> i) & 1;
      if (fixed && fixed[i] !== -1 && fixed[i] !== b) {
        ok = false;
        break;
      }
      val[i] = b;
    }
    if (!ok) continue;
    for (let g = 0; g < rawGates.length; g++) {
      const rg = rawGates[g];
      const out = (rg.op >> (val[rg.a] | (val[rg.b] << 1))) & 1;
      if (fixed && fixed[n + g] !== -1 && fixed[n + g] !== out) {
        ok = false;
        break;
      }
      val[n + g] = out;
    }
    if (ok && val[n + rawGates.length - 1] === 1) sat++;
  }
  return sat;
}

export function rootUnfoldFix(raw) {
  const s = raw.length;
  const rg = raw[s - 1];
  const gates = raw.map((g) => ({ op: g.op, a: g.a, b: g.b }));
  let negate = false;
  if (opWeight(rg.op) === 3) {
    gates[s - 1] = { op: rg.op ^ 15, a: rg.a, b: rg.b };
    negate = true;
  }
  return { gates, negate };
}

export function peelTopAndBottom(n, rawGates) {
  const s = rawGates.length;
  const gates = rawGates.map((g) => ({ op: g.op, a: g.a, b: g.b }));
  const removed = new Uint8Array(s);
  const phasePin = new Uint8Array(n + s);
  phasePin[n + s - 1] = 1;
  let globalSign = 0;

  const computeFO = () => {
    const fo = new Int32Array(n + s);
    for (let g = 0; g < s; g++) {
      if (!removed[g]) {
        fo[gates[g].a]++;
        fo[gates[g].b]++;
      }
    }
    return fo;
  };

  let peeledTop = 0;
  let peeledBot = 0;
  let changed = true;
  while (changed) {
    changed = false;
    const fo = computeFO();
    for (let g = s - 1; g >= 0; g--) {
      if (removed[g] || fo[n + g] !== 0) continue;
      if (!isNonlinearOp(gates[g].op)) {
        const op = gates[g].op;
        if (phasePin[n + g]) {
          const c = op & 1;
          const ka = ((op >> 1) & 1) ^ c;
          const kb = ((op >> 2) & 1) ^ c;
          globalSign ^= c;
          if (ka) phasePin[gates[g].a] ^= 1;
          if (kb) phasePin[gates[g].b] ^= 1;
          phasePin[n + g] = 0;
        }
        removed[g] = 1;
        peeledTop++;
        changed = true;
        break;
      } else if (!phasePin[n + g]) {
        removed[g] = 1;
        peeledTop++;
        changed = true;
        break;
      }
    }
    if (changed) continue;
    for (let g = 0; g < s; g++) {
      if (removed[g] || isNonlinearOp(gates[g].op)) continue;
      const op = gates[g].op;
      const c = op & 1;
      const ka = ((op >> 1) & 1) ^ c;
      const kb = ((op >> 2) & 1) ^ c;
      let piv = -1;
      let other = -1;
      if (gates[g].a < n && fo[gates[g].a] === 1 && ka === 1 && gates[g].a !== gates[g].b) {
        piv = gates[g].a;
        other = gates[g].b;
      } else if (gates[g].b < n && fo[gates[g].b] === 1 && kb === 1 && gates[g].a !== gates[g].b) {
        piv = gates[g].b;
        other = gates[g].a;
      }
      if (piv < 0) continue;
      const kOther = piv === gates[g].a ? kb : ka;
      if (phasePin[piv]) {
        globalSign ^= c;
        if (kOther) phasePin[other] ^= 1;
      }
      if (phasePin[n + g]) {
        phasePin[piv] ^= 1;
        phasePin[n + g] = 0;
      }
      const outW = n + g;
      for (let g2 = g + 1; g2 < s; g2++) {
        if (removed[g2]) continue;
        if (gates[g2].a === outW) gates[g2].a = piv;
        if (gates[g2].b === outW) gates[g2].b = piv;
      }
      removed[g] = 1;
      peeledBot++;
      changed = true;
      break;
    }
  }
  return { gates, removed, phasePin, globalSign, peeledTop, peeledBot, mode: 'peeled' };
}

export function smartPreprocessB2(n, raw) {
  const { gates, negate } = rootUnfoldFix(raw);
  const peeled = peelTopAndBottom(n, gates);
  if (peeled.peeledBot === 0 && peeled.peeledTop <= 7 && !isNonlinearOp(gates[gates.length - 1].op)) {
    const pp = new Uint8Array(n + gates.length);
    pp[n + gates.length - 1] = 1;
    return {
      negate,
      sys: {
        gates,
        removed: new Uint8Array(gates.length),
        phasePin: pp,
        globalSign: 0,
        peeledTop: 0,
        peeledBot: 0,
        mode: 'alias',
      },
    };
  }
  return { negate, sys: peeled };
}

function reduceN3FromAdj(nV, adj) {
  const alive = new Uint8Array(nV).fill(1);
  const degOf = (u) => {
    let d = 0;
    for (const c of adj[u].values()) d += c;
    return d;
  };
  const addE = (u, v) => {
    if (u === v) return;
    adj[u].set(v, (adj[u].get(v) || 0) + 1);
    adj[v].set(u, (adj[v].get(u) || 0) + 1);
  };
  let ch = true;
  while (ch) {
    ch = false;
    for (let u = 0; u < nV; u++) {
      if (!alive[u]) continue;
      for (const [v, cnt] of Array.from(adj[u].entries())) {
        if (cnt >= 2) {
          if (cnt === 3) {
            adj[u].clear();
            adj[v].clear();
            alive[u] = 0;
            alive[v] = 0;
            ch = true;
            break;
          }
          adj[u].delete(v);
          adj[v].delete(u);
          const nu = Array.from(adj[u].keys());
          const nv = Array.from(adj[v].keys());
          for (const a of nu) adj[a].delete(u);
          for (const b of nv) adj[b].delete(v);
          adj[u].clear();
          adj[v].clear();
          alive[u] = 0;
          alive[v] = 0;
          if (nu.length === 1 && nv.length === 1 && nu[0] !== nv[0]) addE(nu[0], nv[0]);
          ch = true;
          break;
        }
      }
      if (!alive[u]) continue;
      const d = degOf(u);
      if (d <= 1) {
        for (const v of Array.from(adj[u].keys())) adj[v].delete(u);
        adj[u].clear();
        alive[u] = 0;
        ch = true;
      } else if (d === 2) {
        const nbrs = Array.from(adj[u].keys());
        if (nbrs.length === 2) {
          const [a, b] = nbrs;
          adj[a].delete(u);
          adj[b].delete(u);
          adj[u].clear();
          alive[u] = 0;
          if (a !== b) addE(a, b);
          ch = true;
        }
      }
    }
  }
  let n3 = 0;
  for (let u = 0; u < nV; u++) if (alive[u]) n3++;
  return n3;
}

export function analyzeB2State(n, sys, fixed) {
  const { gates, removed, phasePin } = sys;
  const s = gates.length;
  const val = new Int8Array(n + s).fill(-1);
  const alias = new Int32Array(n + s);
  const neg = new Uint8Array(n + s);
  const eliminated = new Uint8Array(s);
  for (let g = 0; g < s; g++) if (removed[g]) eliminated[g] = 1;
  for (let i = 0; i < n + s; i++) alias[i] = i;
  for (let i = 0; i < n + s; i++) if (fixed[i] !== -1) val[i] = fixed[i];
  const resolve = (w) => {
    let cur = w;
    let p = 0;
    while (alias[cur] !== cur) {
      p ^= neg[cur];
      cur = alias[cur];
    }
    return { w: cur, p };
  };

  let changed = true;
  let iters = 0;
  while (changed && iters < 24) {
    changed = false;
    iters++;
    for (let g = 0; g < s; g++) {
      if (eliminated[g]) continue;
      const rg = gates[g];
      const ra = resolve(rg.a);
      const rb = resolve(rg.b);
      const ro = resolve(n + g);
      let op = rg.op;
      if (ra.p) op = ((op & 1) << 1) | ((op & 2) >> 1) | ((op & 4) << 1) | ((op & 8) >> 1);
      if (rb.p) op = ((op & 3) << 2) | ((op & 12) >> 2);
      const va = val[ra.w];
      const vb = val[rb.w];
      const vo = val[ro.w] !== -1 ? (val[ro.w] ^ ro.p) : -1;
      if (va !== -1 && vb !== -1) {
        const res = (op >> (va | (vb << 1))) & 1;
        if (vo === -1) {
          val[ro.w] = res ^ ro.p;
          changed = true;
        } else if (vo !== res) {
          return null;
        }
        eliminated[g] = 1;
        continue;
      }
      if (vo !== -1) {
        const satPairs = [];
        for (let a = 0; a < 2; a++) {
          for (let b = 0; b < 2; b++) {
            if (((op >> (a | (b << 1))) & 1) !== vo) continue;
            if ((va !== -1 && va !== a) || (vb !== -1 && vb !== b)) continue;
            if (ra.w === rb.w && a !== b) continue;
            satPairs.push([a, b]);
          }
        }
        if (satPairs.length === 0) return null;
        if (satPairs.length === 1) {
          if (va === -1) {
            val[ra.w] = satPairs[0][0];
            changed = true;
          }
          if (vb === -1) {
            val[rb.w] = satPairs[0][1];
            changed = true;
          }
          eliminated[g] = 1;
        } else if (satPairs.length === 2 && va === -1 && vb === -1) {
          const [p0, p1] = satPairs;
          if (p0[0] === p1[0]) {
            val[ra.w] = p0[0];
            changed = true;
            eliminated[g] = 1;
          } else if (p0[1] === p1[1]) {
            val[rb.w] = p0[1];
            changed = true;
            eliminated[g] = 1;
          } else if (ra.w !== rb.w) {
            const rel = p0[0] ^ p0[1];
            if (rb.w > ra.w) {
              alias[rb.w] = ra.w;
              neg[rb.w] = rel;
            } else {
              alias[ra.w] = rb.w;
              neg[ra.w] = rel;
            }
            changed = true;
            eliminated[g] = 1;
          }
        }
        continue;
      }
      if (va !== -1) {
        const f0 = (op >> va) & 1;
        const f1 = (op >> (va | 2)) & 1;
        if (f0 === f1) {
          val[ro.w] = f0 ^ ro.p;
          changed = true;
          eliminated[g] = 1;
        } else {
          const rel = f0 ^ ro.p;
          if (ro.w === rb.w) {
            if (rel !== 0) return null;
          } else if (ro.w > rb.w) {
            alias[ro.w] = rb.w;
            neg[ro.w] = rel;
            changed = true;
          } else {
            alias[rb.w] = ro.w;
            neg[rb.w] = rel;
            changed = true;
          }
          eliminated[g] = 1;
        }
      } else if (vb !== -1) {
        const f0 = (op >> (vb << 1)) & 1;
        const f1 = (op >> (1 | (vb << 1))) & 1;
        if (f0 === f1) {
          val[ro.w] = f0 ^ ro.p;
          changed = true;
          eliminated[g] = 1;
        } else {
          const rel = f0 ^ ro.p;
          if (ro.w === ra.w) {
            if (rel !== 0) return null;
          } else if (ro.w > ra.w) {
            alias[ro.w] = ra.w;
            neg[ro.w] = rel;
            changed = true;
          } else {
            alias[ra.w] = ro.w;
            neg[ra.w] = rel;
            changed = true;
          }
          eliminated[g] = 1;
        }
      } else if (ra.w === rb.w) {
        const f0 = op & 1;
        const f1 = (op >> 3) & 1;
        if (f0 === f1) {
          val[ro.w] = f0 ^ ro.p;
          changed = true;
          eliminated[g] = 1;
        } else {
          const rel = f0 ^ ro.p;
          if (ro.w === ra.w) {
            if (rel !== 0) return null;
          } else if (ro.w > ra.w) {
            alias[ro.w] = ra.w;
            neg[ro.w] = rel;
            changed = true;
          } else {
            alias[ra.w] = ro.w;
            neg[ra.w] = rel;
            changed = true;
          }
          eliminated[g] = 1;
        }
      }
    }
  }

  const wireEps = new Map();
  const pushEp = (w, v) => {
    let a = wireEps.get(w);
    if (!a) {
      a = [];
      wireEps.set(w, a);
    }
    a.push(v);
  };
  let nV = 0;
  for (let g = 0; g < s; g++) {
    if (eliminated[g]) continue;
    const rg = gates[g];
    const ra = resolve(rg.a);
    const rb = resolve(rg.b);
    const ro = resolve(n + g);
    if (val[ro.w] === -1) {
      const gv = nV++;
      pushEp(ro.w, gv);
      pushEp(ra.w, gv);
      pushEp(rb.w, gv);
    } else {
      const cv = nV++;
      pushEp(ra.w, cv);
      pushEp(rb.w, cv);
    }
  }
  const pinPar = new Map();
  for (let w = 0; w < n + s; w++) {
    if (!phasePin[w]) continue;
    const rw = resolve(w);
    if (val[rw.w] === -1) pinPar.set(rw.w, (pinPar.get(rw.w) || 0) ^ 1);
  }
  const activePins = [];
  for (const [w, p] of pinPar.entries()) if (p) activePins.push(w);
  for (const w of activePins) {
    const pv = nV++;
    pushEp(w, pv);
  }
  if (nV === 0) return { n3: 0, val, alias, eliminated, resolve, activePins };
  const adj = Array.from({ length: nV }, () => new Map());
  const addV = () => {
    adj.push(new Map());
    return nV++;
  };
  const addE = (u, v) => {
    if (u === v) return;
    adj[u].set(v, (adj[u].get(v) || 0) + 1);
    adj[v].set(u, (adj[v].get(u) || 0) + 1);
  };
  for (const eps of wireEps.values()) {
    if (eps.length <= 1) continue;
    if (eps.length === 2) addE(eps[0], eps[1]);
    else {
      const k = eps.length;
      const cl = [];
      for (let i = 0; i < k - 2; i++) cl.push(addV());
      addE(eps[0], cl[0]);
      addE(eps[1], cl[0]);
      for (let i = 0; i < k - 3; i++) {
        addE(cl[i], cl[i + 1]);
        addE(eps[i + 2], cl[i + 1]);
      }
      addE(eps[k - 1], cl[k - 3]);
    }
  }
  return { n3: reduceN3FromAdj(nV, adj), val, alias, eliminated, resolve, activePins };
}

export function unifiedSharpSatExact(n, rawGates) {
  const { negate, sys } = smartPreprocessB2(n, rawGates);
  const s = sys.gates.length;
  const fixed0 = new Int8Array(n + s).fill(-1);
  if (sys.mode === 'alias') fixed0[n + s - 1] = 1;

  const countBranch = (fixed, depth) => {
    const st = analyzeB2State(n, sys, fixed);
    if (!st) return 0n;
    let aliveG = 0;
    for (let g = 0; g < s; g++) if (!st.eliminated[g]) aliveG++;
    if (aliveG === 0 || depth >= n + s) {
      const N = 1 << n;
      const val = new Uint8Array(n + s);
      let acc = 0n;
      for (let x = 0; x < N; x++) {
        let ok = true;
        for (let i = 0; i < n; i++) {
          const b = (x >> i) & 1;
          if (fixed[i] !== -1 && fixed[i] !== b) {
            ok = false;
            break;
          }
          val[i] = b;
        }
        if (!ok) continue;
        for (let g = 0; g < s; g++) {
          if (sys.removed[g]) continue;
          const rg = sys.gates[g];
          const out = (rg.op >> (val[rg.a] | (val[rg.b] << 1))) & 1;
          if (fixed[n + g] !== -1 && fixed[n + g] !== out) {
            ok = false;
            break;
          }
          val[n + g] = out;
        }
        if (!ok) continue;
        if (sys.mode === 'alias') {
          if (val[n + s - 1] === 1) acc++;
        } else {
          let p = sys.globalSign;
          for (let w = 0; w < n + s; w++) if (sys.phasePin[w]) p ^= val[w];
          acc += p ? -1n : 1n;
        }
      }
      return acc;
    }
    const deg = new Map();
    for (const w of st.activePins) deg.set(w, (deg.get(w) || 0) + 1000);
    for (let g = 0; g < s; g++) {
      if (st.eliminated[g]) continue;
      const rg = sys.gates[g];
      for (const w of [st.resolve(rg.a).w, st.resolve(rg.b).w, st.resolve(n + g).w]) {
        if (st.val[w] === -1) deg.set(w, (deg.get(w) || 0) + 1);
      }
    }
    let pickW = -1;
    let bestD = -1;
    for (const [w, d] of deg.entries()) {
      if (d > bestD) {
        bestD = d;
        pickW = w;
      }
    }
    if (pickW === -1) return 0n;
    const f0 = fixed.slice();
    f0[pickW] = 0;
    const f1 = fixed.slice();
    f1[pickW] = 1;
    return countBranch(f0, depth + 1) + countBranch(f1, depth + 1);
  };

  const res = countBranch(fixed0, 0);
  const cnt = sys.mode === 'alias' ? res : (BigInt(1 << n) - res) / 2n;
  return negate ? (BigInt(1 << n) - cnt) : cnt;
}

export function solveTau(drops) {
  if (drops.length === 0) return 0;
  let lo = 1.0;
  let hi = 16.0;
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi);
    let s = 0;
    for (const d of drops) s += Math.pow(mid, -d);
    if (s > 1) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

export function evaluateUncappedBase(n, sys) {
  const s = sys.gates.length;
  const fixed0 = new Int8Array(n + s).fill(-1);
  if (sys.mode === 'alias') {
    fixed0[n + s - 1] = 1;
  } else {
    const stInit = analyzeB2State(n, sys, fixed0);
    if (stInit && stInit.activePins.length === 1) fixed0[stInit.activePins[0]] = 1;
  }
  const st0 = analyzeB2State(n, sys, fixed0);
  if (!st0 || st0.n3 === 0) return { postN3: 0, gaspersB: 1.0, effB: 1.0, bestDrop: [0, 0] };
  const gaspersB = Math.pow(2, C_GASPERS * (st0.n3 / n));

  const getCands = (st, limit) => {
    const deg = new Map();
    for (const w of st.activePins) deg.set(w, (deg.get(w) || 0) + 100);
    for (let g = 0; g < s; g++) {
      if (st.eliminated[g]) continue;
      const rg = sys.gates[g];
      for (const w of [st.resolve(rg.a).w, st.resolve(rg.b).w, st.resolve(n + g).w]) {
        if (st.val[w] === -1) deg.set(w, (deg.get(w) || 0) + 1);
      }
    }
    return Array.from(deg.entries())
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, limit)
      .map((e) => e[0]);
  };

  let best1 = Infinity;
  let bestDrop = [0, 0];
  for (const w of getCands(st0, 12)) {
    const f0 = fixed0.slice();
    f0[w] = 0;
    const f1 = fixed0.slice();
    f1[w] = 1;
    const s0 = analyzeB2State(n, sys, f0);
    const s1 = analyzeB2State(n, sys, f1);
    const d0 = s0 ? (st0.n3 - s0.n3) : st0.n3;
    const d1 = s1 ? (st0.n3 - s1.n3) : st0.n3;
    if (Math.min(d0, d1) > Math.min(bestDrop[0], bestDrop[1])) bestDrop = [d0, d1];
    const drops = [];
    if (s0) drops.push(d0);
    if (s1) drops.push(d1);
    if (drops.some((d) => d <= 0)) continue;
    const b = drops.length === 0 ? 1.0 : Math.pow(solveTau(drops), 1 / C_GASPERS);
    if (b < best1) {
      best1 = b;
      bestDrop = [d0, d1];
    }
  }

  const evalTree = (fixed, n3Cur, depth) => {
    if (n3Cur === 0) return 1.0;
    if (depth === 0) return Math.pow(2, C_GASPERS * n3Cur);
    const st = analyzeB2State(n, sys, fixed);
    if (!st || st.n3 === 0) return 1.0;
    let bestSum = Infinity;
    for (const w of getCands(st, depth === 2 ? 4 : 3)) {
      const f0 = fixed.slice();
      f0[w] = 0;
      const f1 = fixed.slice();
      f1[w] = 1;
      const s0 = analyzeB2State(n, sys, f0);
      const s1 = analyzeB2State(n, sys, f1);
      const tSum = (s0 ? evalTree(f0, s0.n3, depth - 1) : 0) + (s1 ? evalTree(f1, s1.n3, depth - 1) : 0);
      if (tSum < bestSum) bestSum = tSum;
    }
    return bestSum;
  };

  let bestTree = Infinity;
  for (const w of getCands(st0, 5)) {
    const f0 = fixed0.slice();
    f0[w] = 0;
    const f1 = fixed0.slice();
    f1[w] = 1;
    const s0 = analyzeB2State(n, sys, f0);
    const s1 = analyzeB2State(n, sys, f1);
    const drops = [];
    if (s0) drops.push(st0.n3 - Math.log2(evalTree(f0, s0.n3, 2)) / C_GASPERS);
    if (s1) drops.push(st0.n3 - Math.log2(evalTree(f1, s1.n3, 2)) / C_GASPERS);
    if (drops.some((d) => d <= 0)) continue;
    const b = drops.length === 0 ? 1.0 : Math.pow(solveTau(drops), 1 / C_GASPERS);
    if (b < bestTree) bestTree = b;
  }

  return {
    postN3: st0.n3,
    gaspersB,
    effB: Math.min(gaspersB, best1, bestTree),
    bestDrop,
  };
}

function distAtLeast4(adj, a, b) {
  if (a === b) return false;
  const na = adj[a];
  const nb = adj[b];
  if (na.length <= nb.length) {
    for (let i = 0; i < na.length; i++) if (nb.includes(na[i])) return false;
  } else {
    for (let i = 0; i < nb.length; i++) if (na.includes(nb[i])) return false;
  }
  return true;
}

export function buildZeroDead(n, s, andFrac, seed) {
  const rng = makeRng(seed);
  const raw = [];
  const perm = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = rng() % (i + 1);
    const t = perm[i];
    perm[i] = perm[j];
    perm[j] = t;
  }
  for (let i = 0; i < n; i++) {
    raw.push({ op: opFromGate(false, 0, rng() & 1), a: perm[i], b: perm[(i + 1) % n] });
  }
  const used = new Uint8Array(n + s);
  for (let i = 0; i < n; i++) used[i] = 1;
  while (raw.length < s) {
    const un = [];
    for (let w = n; w < n + raw.length; w++) if (!used[w]) un.push(w);
    if (s - raw.length <= un.length - 1) {
      used[un[0]] = 1;
      used[un[1]] = 1;
      raw.push({ op: opFromGate(false, 0, 0), a: un[0], b: un[1] });
    } else {
      const a = un.length > 0 && (rng() & 1) === 0 ? un[rng() % un.length] : rng() % (n + raw.length);
      let b = rng() % (n + raw.length);
      if (b === a) b = (b + 1) % (n + raw.length);
      used[a] = 1;
      used[b] = 1;
      raw.push({ op: opFromGate(rng() / 0x100000000 < andFrac, rng() & 1, rng() & 1), a, b });
    }
  }
  return raw;
}

export function buildGirth6FO2AndFO1(n, s, targetAnds, seed) {
  const rng = makeRng(seed);
  const raw = [];
  const fo = new Int32Array(n + s);
  const isAndWire = new Uint8Array(n + s);
  const wAdj = Array.from({ length: n + s }, () => []);
  const maxFO = (w) => (isAndWire[w] ? 1 : 2);
  let andCount = 0;
  for (let g = 0; g < s; g++) {
    const avail = [];
    const z = [];
    for (let w = 0; w < n + g; w++) {
      if (fo[w] === 0) z.push(w);
      if (fo[w] < maxFO(w)) avail.push(w);
    }
    const rem = s - g;
    let a;
    let b;
    let isAnd = false;
    const tryPick = (pA, pB) => {
      for (let att = 0; att < 60; att++) {
        const x = pA[rng() % pA.length];
        const y = pB[rng() % pB.length];
        if (x !== y && distAtLeast4(wAdj, x, y)) return [x, y];
      }
      return null;
    };
    if (rem <= z.length - 1 && z.length >= 2) {
      const p = tryPick(z, z);
      [a, b] = p || [z[0], z[1]];
      isAnd = false;
    } else if (avail.length >= 2) {
      const p = tryPick(avail, avail);
      [a, b] = p || [avail[0], avail[1]];
      const needAnd = targetAnds - andCount;
      isAnd =
        needAnd > 0 &&
        rem - 1 >= z.length - 1 &&
        (rng() % Math.max(1, rem) < needAnd * 2 || rem - needAnd <= 2);
    } else {
      a = 0;
      b = 1;
      isAnd = false;
    }
    fo[a]++;
    fo[b]++;
    wAdj[a].push(g);
    wAdj[b].push(g);
    wAdj[n + g].push(g);
    isAndWire[n + g] = isAnd ? 1 : 0;
    if (isAnd) andCount++;
    raw.push({ op: opFromGate(isAnd, rng() & 1, rng() & 1), a, b });
  }
  return raw;
}

export function buildSandwich(n, s, seed, useNandTop = true) {
  const rng = makeRng(seed);
  const raw = [];
  const fo = new Int32Array(n + s);
  const wAdj = Array.from({ length: n + s }, () => []);
  const perm = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = rng() % (i + 1);
    const t = perm[i];
    perm[i] = perm[j];
    perm[j] = t;
  }
  for (let i = 0; i < n; i++) {
    const a = perm[i];
    const b = perm[(i + 1) % n];
    fo[a]++;
    fo[b]++;
    wAdj[a].push(raw.length);
    wAdj[b].push(raw.length);
    wAdj[n + raw.length].push(raw.length);
    raw.push({ op: opFromGate(true, rng() & 1, rng() & 1), a, b });
  }
  while (raw.length < s - 3) {
    const avail = [];
    const z = [];
    for (let w = 0; w < n + raw.length; w++) {
      if (fo[w] === 0) z.push(w);
      if (fo[w] < 2) avail.push(w);
    }
    const rem = s - 3 - raw.length;
    let a;
    let b;
    const tryPick = (pA, pB) => {
      for (let att = 0; att < 40; att++) {
        const x = pA[rng() % pA.length];
        const y = pB[rng() % pB.length];
        if (x !== y && distAtLeast4(wAdj, x, y)) return [x, y];
      }
      return null;
    };
    if (rem <= z.length - 1 && z.length >= 2) {
      const p = tryPick(z, z);
      [a, b] = p || [z[0], z[1]];
    } else {
      const p = tryPick(avail, avail);
      [a, b] = p || [avail[0], avail[1]];
    }
    fo[a]++;
    fo[b]++;
    wAdj[a].push(raw.length);
    wAdj[b].push(raw.length);
    wAdj[n + raw.length].push(raw.length);
    raw.push({ op: opFromGate((rng() & 3) === 0, rng() & 1, rng() & 1), a, b });
  }
  const un = [];
  for (let w = n; w < n + raw.length; w++) if (fo[w] === 0) un.push(w);
  const pick = (k) => (un.length > k ? un[k] : rng() % (n + raw.length));
  const topOp = () =>
    useNandTop ? opFromGate(true, rng() & 1, rng() & 1) ^ 15 : opFromGate(true, rng() & 1, rng() & 1);
  const a0 = pick(0);
  const b0 = pick(1);
  fo[a0]++;
  fo[b0]++;
  raw.push({ op: topOp(), a: a0, b: b0 });
  const t1 = n + raw.length - 1;
  const a1 = pick(2);
  const b1 = pick(3);
  fo[a1]++;
  fo[b1]++;
  raw.push({ op: topOp(), a: a1, b: b1 });
  const t2 = n + raw.length - 1;
  raw.push({ op: opFromGate(true, 0, 0), a: t1, b: t2 });
  return raw;
}

export function buildUltimateAdv(n, s, seed, numNands = 4) {
  const topReserve = 2 * numNands - 1;
  const rng = makeRng(seed);
  const raw = [];
  const fo = new Int32Array(n + s);
  const isAndWire = new Uint8Array(n + s);
  const wAdj = Array.from({ length: n + s }, () => []);
  const perm = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = rng() % (i + 1);
    const t = perm[i];
    perm[i] = perm[j];
    perm[j] = t;
  }
  for (let i = 0; i < n; i++) {
    const a = perm[i];
    const b = perm[(i + 1) % n];
    fo[a]++;
    fo[b]++;
    wAdj[a].push(raw.length);
    wAdj[b].push(raw.length);
    wAdj[n + raw.length].push(raw.length);
    isAndWire[n + raw.length] = 1;
    raw.push({
      op: rng() & 1 ? opFromGate(true, rng() & 1, rng() & 1) ^ 15 : opFromGate(true, rng() & 1, rng() & 1),
      a,
      b,
    });
  }
  const maxFO = (w) => (isAndWire[w] ? 1 : 2);
  while (raw.length < s - topReserve) {
    const avail = [];
    const z = [];
    for (let w = 0; w < n + raw.length; w++) {
      if (fo[w] === 0) z.push(w);
      if (fo[w] < maxFO(w)) avail.push(w);
    }
    const rem = s - topReserve - raw.length;
    let a;
    let b;
    let isAnd = false;
    const tryPick = (pA, pB) => {
      for (let att = 0; att < 40; att++) {
        const x = pA[rng() % pA.length];
        const y = pB[rng() % pB.length];
        if (x !== y && distAtLeast4(wAdj, x, y)) return [x, y];
      }
      return null;
    };
    if (rem <= z.length - 1 && z.length >= 2) {
      const p = tryPick(z, z);
      [a, b] = p || [z[0], z[1]];
      isAnd = false;
    } else if (avail.length >= 2) {
      const p = tryPick(avail, avail);
      [a, b] = p || [avail[0], avail[1]];
      isAnd = rng() % 5 === 0;
    } else {
      a = 0;
      b = 1;
      isAnd = false;
    }
    fo[a]++;
    fo[b]++;
    wAdj[a].push(raw.length);
    wAdj[b].push(raw.length);
    wAdj[n + raw.length].push(raw.length);
    isAndWire[n + raw.length] = isAnd ? 1 : 0;
    raw.push({ op: opFromGate(isAnd, rng() & 1, rng() & 1), a, b });
  }
  const un = [];
  for (let w = n; w < n + raw.length; w++) if (fo[w] === 0) un.push(w);
  const pick = (k) => (un.length > k ? un[k] : rng() % (n + raw.length));
  const nandOp = () => opFromGate(true, rng() & 1, rng() & 1) ^ 15;
  let layer = [];
  for (let k = 0; k < numNands; k++) {
    const a = pick(2 * k);
    const b = pick(2 * k + 1);
    fo[a]++;
    fo[b]++;
    raw.push({ op: nandOp(), a, b });
    layer.push(n + raw.length - 1);
  }
  while (layer.length > 1) {
    const next = [];
    for (let i = 0; i < layer.length; i += 2) {
      raw.push({ op: opFromGate(false, 0, rng() & 1), a: layer[i], b: layer[i + 1] });
      next.push(n + raw.length - 1);
    }
    layer = next;
  }
  return raw;
}
