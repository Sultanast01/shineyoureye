// Looks up medicines in NAFDAC's Greenbook, Nigeria's public register of approved drugs.
//
// How: the Greenbook website (greenbook.nafdac.gov.ng) loads its table from a JSON
// search behind the page. We ask that same search one question at a time, the way
// the website does when a person types in its search box. We never download the
// whole register.
//
// Being polite: answers are cached for 12 hours, and each lookup waits at most 8 seconds.
// If the Greenbook can't be reached, we fall back to a small saved list of common
// medicines (data/backup.json) and say clearly that the answer came from the backup.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromGreenbookRow, normaliseNrn } from './clean.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const BACKUP = JSON.parse(fs.readFileSync(path.join(here, '..', 'data', 'backup.json'), 'utf8'));
const GREENBOOK = 'https://greenbook.nafdac.gov.ng/';
const COLUMNS = ['product_name', 'ingredient.ingredient_name', 'product_category.name', 'product_category_id',
  'ingredient.synonym', 'NAFDAC', 'form.name', 'route.name', 'strength', 'applicant.name', 'approval_date', 'status'];
const CACHE_MS = 12 * 60 * 60 * 1000;
const cache = new Map();

export const backupProducts = BACKUP.products;
export const backupInfo = { source: BACKUP.source, copiedOn: BACKUP.copiedOn };

function searchUrl(term, length) {
  const p = new URLSearchParams({ draw: '1', start: '0', length: String(length), 'search[value]': term, 'search[regex]': 'false' });
  COLUMNS.forEach((c, i) => {
    p.set(`columns[${i}][data]`, c);
    p.set(`columns[${i}][name]`, c);
    p.set(`columns[${i}][searchable]`, 'true');
    p.set(`columns[${i}][orderable]`, 'true');
    p.set(`columns[${i}][search][value]`, '');
    p.set(`columns[${i}][search][regex]`, 'false');
  });
  return `${GREENBOOK}?${p}`;
}

// One live search. Throws if the Greenbook is slow, down, or answers with something unexpected.
export async function searchLive(term, { length = 10, fetchImpl = fetch } = {}) {
  const key = `${term.toLowerCase()}|${length}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.products;

  const res = await fetchImpl(searchUrl(term, length), {
    headers: {
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      'User-Agent': 'ShineYourEye/0.1 (student health project; one lookup per user check)',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Greenbook answered ${res.status}`);
  const body = await res.json();
  if (!Array.isArray(body?.data)) throw new Error('Greenbook answer had no data');
  const products = body.data.map(fromGreenbookRow);
  cache.set(key, { at: Date.now(), products });
  return products;
}

function searchBackup(term) {
  const t = term.toLowerCase();
  return backupProducts.filter((p) => p.nrn.toLowerCase() === t || p.name.toLowerCase().includes(t));
}

// Find the product registered under a NAFDAC number.
// Returns { product | null, source: 'live' | 'backup', liveError? }.
export async function findByNrn(rawNrn, opts = {}) {
  const nrn = normaliseNrn(rawNrn);
  try {
    const products = await searchLive(nrn, { length: 10, ...opts });
    return { product: products.find((p) => p.nrn === nrn) ?? null, source: 'live' };
  } catch (err) {
    const product = searchBackup(nrn).find((p) => p.nrn === nrn) ?? null;
    return { product, source: 'backup', liveError: err.message };
  }
}

// Find products by name (used to say "the real X is registered under number Y").
export async function findByName(name, opts = {}) {
  const term = String(name ?? '').trim();
  if (term.length < 3) return { products: [], source: 'none' };
  try {
    return { products: await searchLive(term, { length: 5, ...opts }), source: 'live' };
  } catch (err) {
    return { products: searchBackup(term).slice(0, 5), source: 'backup', liveError: err.message };
  }
}
