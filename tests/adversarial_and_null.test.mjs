import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { anfOf, cubicInvariants, mcPhPlusExact } from '../src/mcBounds.mjs';
import { maxBitIdxBig, pop32 } from '../src/bits.mjs';
import { auditLegacyTensorRefutation } from '../src/maj3Formula.mjs';
import { auditMaj3DensityFamily } from '../src/scaleChain.mjs';
import { upperTriQuad } from '../src/dicksonArf.mjs';
import { buildReceipt, scanPrivacy, verifyReceiptParity } from '../src/verifier.mjs';
import { auditMaj7AiRefutation, evalMaj7_4And } from '../src/exteriorHcAndMcsp.mjs';
import {
  auditBarvinokHc4Direct,
  auditTruthTableSaturationRefutation,
} from '../src/cliffordExtent.mjs';

test('ADVERSARIAL: omitting upperTriQuad over F_2 fails on ker(B) vector', () => {
  // For Q(x) = x_0 x_1 + x_2 x_3, w = (1,1,1,1) satisfies B(w, v) = 0 for w itself
  // Wait: for Q(x) = x_0 x_1, w = (1,1) has B(w, w) = 0 yet Q(w) = 1 != 0!
  const adj = [2n, 1n];
  assert.equal(upperTriQuad(adj, 0b11n), 1);
});

test('ADVERSARIAL: legacy tensor product dual 2241/35 is refuted', () => {
  const audit = auditLegacyTensorRefutation();
  assert.equal(audit.refuted, true);
  assert.equal(audit.impliedBoundOnO2IfMultiplicative > audit.knownUpperBoundOnO2, true);
});

test('ADVERSARIAL: MAJ_3^{o d} refutes alpha >= 1 => superlinear formula equivalence', () => {
  const fam = auditMaj3DensityFamily(8);
  assert.equal(fam.every((r) => r.alpha < 0.5), true);
});

test('MATCHED NULL: affine functions have MC_PH+ === 0 and cubic flattenRank === 0', () => {
  // f(x) = x_0 ^ x_2 ^ x_3 ^ 1 on 4 vars
  const tt = new Uint8Array(16);
  for (let x = 0; x < 16; x++) tt[x] = ((x >> 0) ^ (x >> 2) ^ (x >> 3) ^ 1) & 1;
  const { a, deg } = anfOf(tt, 4);
  assert.equal(deg, 1);
  assert.equal(cubicInvariants(a, 4).flattenRank, 0);
  assert.equal(mcPhPlusExact(tt, 4, 4), 0);
});

test('ADVERSARIAL: verifier rejects injected FALSIFIED witness', () => {
  const rec = buildReceipt({
    expectedCount: 1,
    privacyLeaks: [],
    results: [
      {
        file: 'W99_fake.mjs',
        id: 'W99_FAKE',
        status: 'FALSIFIED',
        deterministic: true,
        sha256: 'a'.repeat(64),
        rawSha256: 'a'.repeat(64),
      },
    ],
  });
  assert.equal(rec.verdict, 'VERIFICATION_FAILED');
});

test('ADVERSARIAL: scanPrivacy detects synthetic email and machine path leaks', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pnp-v2-privacy-'));
  try {
    const sub = path.join(tmp, 'nested');
    fs.mkdirSync(sub);
    const syntheticEmail = ['test', 'example.com'].join('@');
    const syntheticPath = ['/', 'Users', '/', 'alice', '/', 'repo'].join('');
    fs.writeFileSync(path.join(sub, 'leak.md'), `contact ${syntheticEmail} at ${syntheticPath}\n`);
    const leaks = scanPrivacy(tmp);
    assert.equal(leaks.length, 1);
    assert.equal(leaks[0].emailHits, 1);
    assert.equal(leaks[0].machinePathHits, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('ADVERSARIAL: verifyReceiptParity catches hash drift and witnessCount drift', () => {
  const committed = { witnessCount: 6, suiteSha256: 'a'.repeat(64) };
  const driftHash = { witnessCount: 6, suiteSha256: 'b'.repeat(64) };
  const driftCount = { witnessCount: 5, suiteSha256: 'a'.repeat(64) };
  assert.equal(verifyReceiptParity(committed, committed).ok, true);
  assert.equal(verifyReceiptParity(committed, driftHash).ok, false);
  assert.equal(verifyReceiptParity(committed, driftCount).ok, false);
});

test('ADVERSARIAL: formal partial-derivative rank over F_2[x]/(x^2-x) exceeds 2m at m=2', () => {
  // Explicit m=2 witness where x_i^2=x_i reduction gives formal derivative rank 5 > 2m = 4
  const tt = new Uint8Array(64);
  for (let x = 0; x < 64; x++) {
    const z1 = (pop32(0b000011 & x) & 1) & (pop32(0b111000 & x) & 1);
    const z2 = ((pop32(0b101101 & x) & 1) ^ z1) & ((pop32(0b100111 & x) & 1) ^ z1);
    const st = x | (z1 << 6) | (z2 << 7);
    tt[x] = pop32(0b11010101 & st) & 1;
  }
  const { a } = anfOf(tt, 6);
  const pivots = new Map();
  for (let i = 0; i < 6; i++) {
    const bi = 1 << i;
    let m = 0n;
    for (let s = 0; s < 64; s++) {
      if ((s & bi) && a[s] && (s ^ bi) !== 0) m |= 1n << BigInt(s ^ bi);
    }
    while (m > 0n) {
      const p = maxBitIdxBig(m);
      const ex = pivots.get(p);
      if (ex !== undefined) m ^= ex;
      else { pivots.set(p, m); break; }
    }
  }
  assert.equal(pivots.size, 5);
  assert.equal(pivots.size > 4, true);
  assert.equal(cubicInvariants(a, 6).flattenRank <= 3, true);
});

test('ADVERSARIAL: 4-AND MAJ_7 maxes out AI=4 and RDim(3,3)=0', () => {
  const res = auditMaj7AiRefutation();
  assert.equal(res.refuted, true);
  assert.equal(res.circuitErrors, 0);
  assert.equal(res.maj7AndGates, 4);
  assert.equal(res.maj7Ai, 4);
  assert.equal(res.maj7Rdim33, 0);
  assert.equal(evalMaj7_4And(0b0001111).out, 1);
  assert.equal(evalMaj7_4And(0b0000111).out, 0);
});

test('AUDIT: non-aliased HC_4 Z_C(z) (deg 5) has no real sign change in (0, 1)', () => {
  const res = auditBarvinokHc4Direct();
  assert.equal(res.ok, true);
  assert.equal(res.zero.z0, 0);
  assert.equal(res.walsh.z0, 24);
  assert.equal(res.zero.hasSignChangeIn01, false);
  assert.equal(res.walsh.hasSignChangeIn01, false);
});

test('ADVERSARIAL: balanced-cut F_2 rank saturates to balanced null by m=N', () => {
  const res = auditTruthTableSaturationRefutation();
  assert.equal(res.refuted, true);
});
