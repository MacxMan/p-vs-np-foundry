import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { discoverWitnesses, EXPECTED_WITNESS_COUNT, verifySuite } from '../src/verifier.mjs';

const execFileAsync = promisify(execFile);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('discovers all 6 v2.0.0 theorem witnesses', () => {
  const list = discoverWitnesses(path.join(REPO_ROOT, 'witnesses'));
  assert.equal(list.length, EXPECTED_WITNESS_COUNT);
});

test('verify_runner.mjs is cwd-independent with --check-receipt', async () => {
  const runner = path.join(REPO_ROOT, 'verify_runner.mjs');
  const { stdout } = await execFileAsync(process.execPath, [runner, '--check-receipt', '--quiet'], {
    cwd: os.tmpdir(),
    encoding: 'utf8',
  });
  assert.match(stdout, /VERIFIED_6_OF_6/);
});

test('verifySuite reports deterministic PRIVACY_CLEAN receipt', async () => {
  const { receipt, allVerified } = await verifySuite({ repoRoot: REPO_ROOT });
  assert.equal(allVerified, true);
  assert.equal(receipt.determinism, 'DETERMINISTIC_MATCH_OK');
  assert.equal(receipt.privacyStatus, 'PRIVACY_CLEAN');
  assert.equal(receipt.witnessCount, 6);
});
