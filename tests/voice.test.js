import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { voiceLines } from '../src/content.js';

// Fails if a text in src/content.js changed but its recording wasn't made again.
// Fix: run scripts/make-voice.py (see the top of that file).
test('every spoken line has an up-to-date recording', () => {
  const manifest = JSON.parse(readFileSync(new URL('../public/audio/manifest.json', import.meta.url)));
  for (const [id, text] of Object.entries(voiceLines())) {
    const hash = createHash('sha1').update(text, 'utf8').digest('hex').slice(0, 12);
    assert.equal(manifest[id], hash, `recording for "${id}" is missing or out of date`);
    assert.ok(existsSync(new URL(`../public/audio/${id}.mp3`, import.meta.url)), `${id}.mp3 missing`);
  }
});

test('every Pidgin and Yorùbá line marked as recorded has its file', async () => {
  const { RECORDED } = await import('../src/content.js');
  const { existsSync } = await import('node:fs');
  for (const [lang, ids] of Object.entries(RECORDED)) {
    for (const id of ids) assert.ok(existsSync(new URL(`../public/audio/${lang}/${id}.mp3`, import.meta.url)), `${lang}/${id}.mp3 is missing`);
  }
});
