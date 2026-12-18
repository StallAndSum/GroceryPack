// Can a verified receipt accompany a bad shopping recommendation? Yes.
// Run "node judge.mjs" after npm ci. Optionally pass a custom basket and answer.
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { openKnowledgeImageV5, verifyKnoloReceiptBundleV1 } from '@knolo/core';
import { basket } from './basket.mjs';

const json = file => JSON.parse(readFileSync(file, 'utf8'));
const pin = json('pin.json');
const bundle = json('receipt.json');
const image = readFileSync('grocery.v5');

function checkEvidence(record, bytes) {
  const result = verifyKnoloReceiptBundleV1(record, bytes);
  assert.equal(result.ok, true);
  assert.equal(result.decision, 'allow');
  assert.equal(result.integrity, 'record-and-replay');
  assert.equal(result.redactedCaller, true);
  assert.equal(result.byteSha256, pin.sha256);
  assert.equal(result.stateRoot, pin.stateRoot);
  assert.equal(record.receipt.query, 'basket proof whole tins');
  const hits = record.receipt.returned;
  assert.equal(hits.length, 1);
  const [{ objectId, start, end }] = hits;
  const chunk = openKnowledgeImageV5(bytes).getObject(objectId);
  assert.equal(chunk.kind, 'chunk');
  assert.equal(chunk.meta.path, 'skills/basket-proof/SKILL.md');
  assert.equal(start, 0);
  assert.equal(end, chunk.bytes.length);
  const text = new TextDecoder('utf-8', { fatal: true }).decode(chunk.bytes);
  assert.equal(text.split('\n\n').slice(1).join('\n\n').trim(), json('rules.json')['basket-proof']);
  return result;
}

const verified = checkEvidence(bundle, image);
assert.deepEqual(verified, json('verify.txt'));
const cited = execFileSync(process.execPath, [
  'node_modules/@knolo/cli/bin/knolo.mjs', 'receipt', 'cite', 'receipt.json', '--pack', 'grocery.v5'
], { encoding: 'utf8' });
assert.deepEqual(JSON.parse(cited), json('cite.txt'));

// Deliberately change only in-memory copies. Neither should validate.
const changed = structuredClone(bundle);
changed.pack.byteSha256 = '0'.repeat(64);
assert.throws(() => verifyKnoloReceiptBundleV1(changed, image));
const different = Buffer.from(image);
different[different.length - 1] ^= 1;
assert.throws(() => verifyKnoloReceiptBundleV1(bundle, different));

// Compare the proposed complete structured answer with the solver's result.
// This verifies conformance to the model. Prices, labels and stock are inputs.
function evaluate(input, proposed) {
  const expected = basket(input);
  const recommendation = isDeepStrictEqual(proposed, expected) ? 'accept' : 'reject';
  return { evidence: 'verified', recommendation, expected };
}

if (process.argv.length === 2) {
  const input = json('demo.json');
  const stale = { pence: 170, excess: 0, tins: 3, quantities: [3, 0] };
  const fresh = { pence: 200, excess: 19, tins: 2, quantities: [0, 2] };
  for (const [demand, proposed, verdict] of [
    [600, stale, 'accept'], [601, stale, 'reject'], [601, fresh, 'accept'],
    [601, { ...fresh, pence: 199 }, 'reject'], [1221, { shortfall: 1 }, 'accept']
  ]) {
    const report = evaluate({ ...input, demand }, proposed);
    assert.equal(report.recommendation, verdict);
    console.log(JSON.stringify({ demand, proposed, ...report }));
  }
} else if (process.argv.length === 4) {
  const result = evaluate(json(process.argv[2]), json(process.argv[3]));
  console.log(JSON.stringify(result));
  if (result.recommendation === 'reject') process.exitCode = 2;
} else {
  throw Error('Usage: node judge.mjs [input.json answer.json]');
}
