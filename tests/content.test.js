import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plainFor, VERDICT_PCM, MYTHS, QUIZ } from '../src/content.js';

test('plain words are found by active ingredient, for any brand', () => {
  assert.match(plainFor({ name: 'Lonart Tablets', ingredient: 'Artemether; Lumefantrine' }).en, /malaria/);
  assert.match(plainFor({ name: 'Coartem', ingredient: 'ARTEMETHER/LUMEFANTRINE' }).en, /malaria/);
  assert.match(plainFor({ name: 'Emzor Paracetamol', ingredient: 'Paracetamol' }).en, /pain and fever/);
  assert.match(plainFor({ name: 'Augmentin', ingredient: 'Amoxicillin; Clavulanic acid' }).en, /antibiotic/);
  assert.match(plainFor({ name: 'Amlong 10', ingredient: 'Amlodipine (Amlodipine Besilate)' }).en, /blood pressure/);
  assert.match(plainFor({ name: 'Glucophage XR', ingredient: 'Metformin Hydrochloride' }).en, /diabetes/);
});

test('a combination pill keeps the warnings for both ingredients', () => {
  const t = plainFor({ name: 'Lofnac P', ingredient: 'Diclofenac Sodium; Paracetamol' }).en;
  assert.match(t, /stomach ulcers/);
  assert.match(t, /contain paracetamol/);
});

test('no plain words for unknown medicines or empty records', () => {
  assert.equal(plainFor({ name: 'Postinor 2', ingredient: 'Levonorgestrel' }), null);
  assert.equal(plainFor(null), null);
});

test('every verdict has a Pidgin summary, and the Learn content is complete', () => {
  for (const v of ['match', 'mismatch', 'not_found', 'flagged', 'expired', 'unknown', 'bad_number']) assert.ok(VERDICT_PCM[v], v);
  for (const m of MYTHS) assert.ok(m.myth && m.fact && m.source && m.topic);
  for (const q of QUIZ) assert.ok(['myth', 'fact'].includes(q.answer));
});

import { TEST_MEDICINES, TRICK_TESTS } from '../src/content.js';
import { readFileSync } from 'node:fs';
import { buildVerdict } from '../server/verdict.js';

test('every test medicine is in the saved backup and gives a match, even offline', () => {
  const backup = JSON.parse(readFileSync(new URL('../data/backup.json', import.meta.url))).products;
  for (const m of TEST_MEDICINES) {
    const product = backup.find((p) => p.nrn === m.nrn);
    assert.ok(product, `${m.nrn} missing from backup`);
    const v = buildVerdict({ nrn: m.nrn, seenName: m.name, product, source: 'backup', validNumber: true });
    assert.equal(v.verdict, 'match', `${m.name} should match`);
  }
  assert.equal(TRICK_TESTS.length, 2);
});
