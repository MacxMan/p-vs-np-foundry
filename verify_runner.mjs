#!/usr/bin/env node
/**
 * verify_runner.mjs — Thin, cwd-independent CLI entrypoint for p-vs-np-foundry v2.0.0.
 *
 * Flags:
 *   --write-receipt   Write freshly computed RECEIPT.json to repo root.
 *   --check-receipt   Verify committed RECEIPT.json matches fresh deterministic run.
 *   --quiet           Emit concise single-line summary instead of full JSON receipt.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyReceiptParity, verifySuite } from './src/verifier.mjs';

const REPO_ROOT = path.dirname(fileURLToPath(import.meta.url));
const RECEIPT_PATH = path.join(REPO_ROOT, 'RECEIPT.json');

const args = new Set(process.argv.slice(2));
const writeReceipt = args.has('--write-receipt');
const checkReceipt = args.has('--check-receipt');
const quiet = args.has('--quiet');

const { receipt, allVerified } = await verifySuite({ repoRoot: REPO_ROOT });

let parityOk = true;
if (checkReceipt) {
  if (!fs.existsSync(RECEIPT_PATH)) {
    console.error('ERROR: RECEIPT.json missing; run with --write-receipt first.');
    process.exit(1);
  }
  const committed = JSON.parse(fs.readFileSync(RECEIPT_PATH, 'utf8'));
  const parity = verifyReceiptParity(committed, receipt);
  if (!parity.ok) {
    parityOk = false;
    console.error('ERROR: Receipt parity check failed:');
    for (const r of parity.reasons) console.error('  - ' + r);
  }
}

if (writeReceipt) {
  fs.writeFileSync(RECEIPT_PATH, JSON.stringify(receipt, null, 2) + '\n', 'utf8');
}

if (quiet) {
  console.log(
    `${receipt.verdict} | ${receipt.determinism} | ${receipt.privacyStatus} | sha256=${receipt.suiteSha256}`
  );
} else {
  console.log(JSON.stringify(receipt, null, 2));
}

if (!allVerified || !parityOk) {
  process.exit(1);
}
