import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, cleanDescription, normaliseNrn, looksLikeNrn } from '../server/clean.js';
import { nameMatches, buildVerdict } from '../server/verdict.js';
import { findByNrn, backupProducts } from '../server/greenbook.js';

const lonart = backupProducts.find((p) => p.nrn === '04-8969');
const offline = async () => { throw new Error('offline'); };

test('cleans Greenbook names and descriptions', () => {
  assert.equal(cleanName('Lonart Tablets**'), 'Lonart Tablets');
  assert.equal(cleanName('Emzor Paracetamol Tablet## (check description)'), 'Emzor Paracetamol Tablet');
  const d = cleanDescription('Tablet\r\nWhite tablet &#039;&#039;PL&#039;&#039;\r\n\r\n22\tRNW\tsomeone@mail.com\t14805555');
  assert.equal(d, 'Tablet — White tablet "PL"');
  assert.ok(!d.includes('@'));
});

test('normalises NAFDAC numbers people type or photos read', () => {
  assert.equal(normaliseNrn(' a4 – 1680 '), 'A4-1680');
  assert.equal(normaliseNrn('04-89O9'), '04-8909');
  assert.equal(normaliseNrn('NAFDAC Reg. No: 04-8969'.replace('Reg. No', 'REGNO').replace(/\s/g, '')), '04-8969');
  assert.equal(normaliseNrn('A3-100882'), 'A3-100882');
  assert.ok(looksLikeNrn('048969') && !looksLikeNrn('hello'));
});

test('matches the brand name, with a little typo tolerance', () => {
  assert.ok(nameMatches('Lonart', 'Lonart Tablets'));
  assert.ok(nameMatches('LONART 20/120 tabs', 'Lonart Tablets'));
  assert.ok(nameMatches('Lonarl', 'Lonart Tablets'));
  assert.ok(!nameMatches('Coartem', 'Lonart Tablets'));
  assert.ok(nameMatches('', 'Lonart Tablets'));
});

test('verdicts', () => {
  const today = new Date('2026-12-27');
  assert.equal(buildVerdict({ nrn: '04-8969', seenName: 'Lonart', product: lonart, source: 'live', today }).verdict, 'match');
  assert.equal(buildVerdict({ nrn: '04-8969', seenName: 'Coartem', product: lonart, source: 'live', today }).verdict, 'mismatch');
  assert.equal(buildVerdict({ nrn: '04-0000', product: null, source: 'live', today }).verdict, 'not_found');
  assert.equal(buildVerdict({ nrn: '04-0000', product: null, source: 'backup', today }).verdict, 'unknown');
  assert.equal(buildVerdict({ nrn: 'x', validNumber: false }).verdict, 'bad_number');
});

test('falls back to the backup list when the Greenbook is unreachable', async () => {
  const r = await findByNrn('04-8969', { fetchImpl: offline });
  assert.equal(r.source, 'backup');
  assert.equal(r.product.name, 'Lonart Tablets');
  const missing = await findByNrn('04-0000', { fetchImpl: offline });
  assert.equal(missing.product, null);
});

test('reads a live Greenbook answer', async () => {
  const fake = async () => ({ ok: true, json: async () => ({ data: [{ product_name: 'Lonart Tablets**', NAFDAC: '04-8969', product_id: 5983,
    ingredient: { ingredient_name: 'Artemether; Lumefantrine' }, applicant: { name: 'Greenlife Pharmaceutical Limited' },
    form: { name: 'Tablet' }, status: 'Active', product_description: 'Uncoated Tablet.\r\nYellow tablet' }] }) });
  const r = await findByNrn('04-8969', { fetchImpl: fake });
  assert.equal(r.source, 'live');
  assert.equal(r.product.looksLike, 'Uncoated Tablet. — Yellow tablet');
});

import { parseExpiry } from '../server/vision.js';

test('reads expiry dates the way packs print them', () => {
  assert.equal(parseExpiry('EXP 03/2027'), '2027-03-31');
  assert.equal(parseExpiry('Exp. Date: 2026-11'), '2026-11-30');
  assert.equal(parseExpiry('MAR 2027'), '2027-03-31');
  assert.equal(parseExpiry('15/02/28'), '2028-02-29');
  assert.equal(parseExpiry('nonsense'), null);
});

test('an expired pack is flagged even when the number matches', () => {
  const today = new Date('2026-12-28');
  const v = buildVerdict({ nrn: '04-8969', seenName: 'Lonart', product: lonart, source: 'live', packExpiry: '2026-06-30', today });
  assert.equal(v.verdict, 'expired');
  assert.equal(buildVerdict({ nrn: '04-8969', seenName: 'Lonart', product: lonart, source: 'live', packExpiry: '2027-03-31', today }).verdict, 'match');
});

import { tokens, findNrns, matchAlerts, buildAlertVerdict, hoaxSigns, getAlerts, alertsMentioningNrn } from '../server/alerts.js';

test('alert checker finds the real NAFDAC alert for a forwarded message', async () => {
  const data = await getAlerts({ fetchImpl: offline, force: true });
  assert.equal(data.source, 'backup');
  const msg = 'BREAKING!!! NAFDAC warns that fake Augmentin 625mg batch AC3N is in the market. Share with everyone!!!';
  const v = buildAlertVerdict(msg, data, new Date('2026-12-29'));
  assert.equal(v.verdict, 'official');
  assert.match(v.matches[0].title, /Augmentin 625mg/);
  assert.ok(v.hoaxSigns.length >= 1);
  assert.match(v.reply, /real NAFDAC alert/);
});

test('alert checker says old, related or not found', async () => {
  const data = await getAlerts({ fetchImpl: offline });
  assert.equal(buildAlertVerdict('Please beware, Paludex artemether lumefantrine tablets are counterfeit', data, new Date('2026-12-29')).verdict, 'old');
  assert.equal(buildAlertVerdict('NAFDAC says drinking hot water and salt kills malaria in one day, forward to all groups', data).verdict, 'not_found');
});

test('finds NAFDAC numbers named in alerts', async () => {
  const data = await getAlerts({ fetchImpl: offline });
  assert.deepEqual(findNrns('fake number 04-6433 and A11-100025'), ['04-6433', 'A11-100025']);
  assert.equal(alertsMentioningNrn('04-6433', data.alerts).length, 1);
  assert.equal(alertsMentioningNrn('04-8969', data.alerts).length, 0);
  assert.ok(!tokens('Public Alert NAFDAC tablets').length);
});

test('alert dates read naturally', async () => {
  const { niceDate } = await import('../server/alerts.js');
  assert.equal(niceDate('2026-04-30'), '30 Apr 2026');
});
