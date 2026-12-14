#!/usr/bin/env node
/**
 * verify_runner.mjs — Back-to-back deterministic verifier + privacy gate.
 * Discovers all flat campaign_*.mjs files, runs each twice, asserts identical SHA-256.
 * Emits RECEIPT.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = process.cwd();
const RECEIPT_OUT = path.join(ROOT, 'RECEIPT.json');
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

function canonicalize(val) {
  if (val === null || typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(canonicalize).join(',') + ']';
  const keys = Object.keys(val).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalize(val[k])).join(',') + '}';
}

function sha256(str) {
  return crypto.createHash('sha256').update(str).digest('hex');
}

async function runCampaignOnce(file) {
  const { stdout } = await execFileAsync(process.execPath, [path.join(ROOT, file)], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  const parsed = JSON.parse(stdout.trim());
  if (parsed.status !== 'VERIFIED' && parsed.status !== 'FALSIFIED') {
    throw new Error(`${file}: invalid status "${parsed.status}" (expected VERIFIED or FALSIFIED)`);
  }
  const canon = canonicalize(parsed);
  return { parsed, hash: sha256(canon) };
}

function scanPrivacy() {
  const leaks = [];
  const files = fs.readdirSync(ROOT, { withFileTypes: true })
    .filter((d) => d.isFile() && /\.(mjs|js|json|md|lean|txt)$/.test(d.name))
    .map((d) => d.name)
    .sort();
  for (const f of files) {
    if (f === 'RECEIPT.json') continue;
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const hits = text.match(EMAIL_RE);
    if (hits && hits.length > 0) leaks.push({ file: f, count: hits.length });
  }
  return leaks;
}

async function main() {
  const campaigns = fs.readdirSync(ROOT)
    .filter((f) => /^campaign_.*\.mjs$/.test(f))
    .sort();

  const results = new Array(campaigns.length);
  const concurrency = Math.max(1, Math.min(4, os.cpus().length || 2));
  let nextIdx = 0;

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= campaigns.length) break;
      const file = campaigns[idx];
      const r1 = await runCampaignOnce(file);
      const r2 = await runCampaignOnce(file);
      const match = r1.hash === r2.hash;
      results[idx] = {
        file,
        id: r1.parsed.id || file,
        status: r1.parsed.status,
        deterministic: match,
        sha256: r1.hash,
        closedCount: Array.isArray(r1.parsed.closedClaims) ? r1.parsed.closedClaims.length : 0,
        openCount: Array.isArray(r1.parsed.openAxioms) ? r1.parsed.openAxioms.length : 0,
      };
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  const deterministicOk = results.every((r) => r.deterministic);
  const privacyLeaks = scanPrivacy();
  const suiteSha256 = sha256(canonicalize(results.map((r) => [r.file, r.status, r.sha256])));

  const receipt = {
    schema: 'macxman-verify-receipt/v1',
    campaignCount: results.length,
    determinism: deterministicOk ? 'DETERMINISTIC_MATCH_OK' : 'DETERMINISTIC_MISMATCH',
    privacyStatus: privacyLeaks.length === 0 ? 'PRIVACY_CLEAN' : 'PRIVACY_LEAK_DETECTED',
    privacyLeaks,
    suiteSha256,
    campaigns: results,
  };

  fs.writeFileSync(RECEIPT_OUT, JSON.stringify(receipt, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(receipt, null, 2));

  if (!deterministicOk || privacyLeaks.length > 0) {
    process.exit(1);
  }
}

main();
