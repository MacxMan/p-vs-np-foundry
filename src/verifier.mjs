/**
 * src/verifier.mjs — Hardened Back-to-Back Deterministic Verifier & OPSEC Privacy Gate
 * for p-vs-np-foundry v2.0.0 (receipt schema v2).
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const EXPECTED_WITNESS_COUNT = 9;
export const FOUNDRY_VERSION = '2.2.0';

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const SECRET_RE = /(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AIza[0-9A-Za-z_-]{25,}|sk-[A-Za-z0-9]{20,}|xoxb-[A-Za-z0-9-]{20,})/g;
const MACHINE_PATH_RE = /(?:\/Users\/|\/home\/|\/app\/applet|[A-Za-z]:\\Users\\)/g;
const SCANNED_EXT_RE = /\.(mjs|js|json|md|txt|cff|yml|yaml|toml)$/;

export function canonicalizeRaw(val) {
  if (val === null || typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(canonicalizeRaw).join(',') + ']';
  const keys = Object.keys(val).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalizeRaw(val[k])).join(',') + '}';
}

export function canonicalizeForHash(val) {
  if (val === null) return 'null';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return JSON.stringify(String(val));
    if (Math.abs(val) < 1e-10) return '0';
    if (Number.isInteger(val)) return String(val);
    return JSON.stringify(Number(val.toPrecision(10)));
  }
  if (typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(canonicalizeForHash).join(',') + ']';
  const keys = Object.keys(val).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalizeForHash(val[k])).join(',') + '}';
}

export function sha256(str) {
  return crypto.createHash('sha256').update(str).digest('hex');
}

export function discoverWitnesses(witnessesDir) {
  return fs
    .readdirSync(witnessesDir)
    .filter((f) => /^W\d+_.*\.mjs$/.test(f))
    .sort();
}

export async function runWitnessOnce(witnessesDir, file, repoRoot) {
  const { stdout } = await execFileAsync(process.execPath, [path.join(witnessesDir, file)], {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  const parsed = JSON.parse(stdout.trim());
  if (parsed.status !== 'VERIFIED' && parsed.status !== 'FALSIFIED') {
    throw new Error(`${file}: invalid status "${parsed.status}" (expected VERIFIED or FALSIFIED)`);
  }
  return {
    parsed,
    rawHash: sha256(canonicalizeRaw(parsed)),
    canonicalHash: sha256(canonicalizeForHash(parsed)),
  };
}

export function scanPrivacy(repoRoot) {
  const leaks = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full);
      } else if (SCANNED_EXT_RE.test(ent.name)) {
        if (path.relative(repoRoot, full) === 'RECEIPT.json') continue;
        const text = fs.readFileSync(full, 'utf8');
        const emails = text.match(EMAIL_RE) || [];
        const secrets = text.match(SECRET_RE) || [];
        const paths = text.match(MACHINE_PATH_RE) || [];
        if (emails.length > 0 || secrets.length > 0 || paths.length > 0) {
          leaks.push({
            file: path.relative(repoRoot, full),
            emailHits: emails.length,
            secretHits: secrets.length,
            machinePathHits: paths.length,
          });
        }
      }
    }
  };
  walk(repoRoot);
  return leaks.sort((a, b) => a.file.localeCompare(b.file));
}

export function buildReceipt({
  results,
  privacyLeaks,
  expectedCount = EXPECTED_WITNESS_COUNT,
  version = FOUNDRY_VERSION,
}) {
  const deterministicOk = results.every((r) => r.deterministic);
  const suiteSha256 = sha256(
    canonicalizeRaw(results.map((r) => [r.file, r.status, r.sha256]))
  );
  const rawSuiteSha256 = sha256(
    canonicalizeRaw(results.map((r) => [r.file, r.status, r.rawSha256]))
  );
  const allVerified =
    results.length === expectedCount &&
    results.every((r) => r.status === 'VERIFIED') &&
    deterministicOk &&
    privacyLeaks.length === 0;

  return {
    schema: 'macxman-verify-receipt/v2',
    foundry: 'p-vs-np-foundry',
    version,
    verdict: allVerified ? `VERIFIED_${expectedCount}_OF_${expectedCount}` : 'VERIFICATION_FAILED',
    witnessCount: results.length,
    determinism: deterministicOk ? 'DETERMINISTIC_MATCH_OK' : 'DETERMINISTIC_MISMATCH',
    privacyStatus: privacyLeaks.length === 0 ? 'PRIVACY_CLEAN' : 'PRIVACY_LEAK_DETECTED',
    privacyLeaks,
    suiteSha256,
    rawSuiteSha256,
    witnesses: results,
  };
}

export function verifyReceiptParity(committedReceipt, freshReceipt) {
  const reasons = [];
  if (committedReceipt.witnessCount !== freshReceipt.witnessCount) {
    reasons.push(
      `witnessCount mismatch: committed=${committedReceipt.witnessCount}, fresh=${freshReceipt.witnessCount}`
    );
  }
  if (committedReceipt.suiteSha256 !== freshReceipt.suiteSha256) {
    reasons.push(
      `suiteSha256 mismatch: committed=${committedReceipt.suiteSha256}, fresh=${freshReceipt.suiteSha256}`
    );
  }
  return { ok: reasons.length === 0, reasons };
}

export async function verifySuite({
  repoRoot,
  witnessesDir = path.join(repoRoot, 'witnesses'),
  expectedCount = EXPECTED_WITNESS_COUNT,
  concurrency = Math.max(1, Math.min(4, os.cpus().length || 2)),
  version = FOUNDRY_VERSION,
}) {
  const witnesses = discoverWitnesses(witnessesDir);
  const results = new Array(witnesses.length);
  let nextIdx = 0;

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= witnesses.length) break;
      const file = witnesses[idx];
      const r1 = await runWitnessOnce(witnessesDir, file, repoRoot);
      const r2 = await runWitnessOnce(witnessesDir, file, repoRoot);
      const match = r1.rawHash === r2.rawHash && r1.canonicalHash === r2.canonicalHash;
      results[idx] = {
        file,
        id: r1.parsed.id || file,
        status: r1.parsed.status,
        deterministic: match,
        sha256: r1.canonicalHash,
        rawSha256: r1.rawHash,
        claimType: r1.parsed.claimType || 'THEOREM',
      };
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  const privacyLeaks = scanPrivacy(repoRoot);
  const receipt = buildReceipt({ results, privacyLeaks, expectedCount, version });
  return { receipt, allVerified: receipt.verdict === `VERIFIED_${expectedCount}_OF_${expectedCount}` };
}
