// Decides what to tell the user after a lookup.
//
// We never say a medicine is "genuine" or "safe": a fake can copy a real number.
// We only say whether the details match NAFDAC's official record, and list what to check next.
//
// Verdicts:
//   match       the number is registered and belongs to the drug the user named (or no name given)
//   mismatch    the number is registered, but to a DIFFERENT drug or company (a common fake trick)
//   not_found   the live Greenbook has no product with this number
//   unknown     we couldn't reach the Greenbook and the number isn't in our backup list
//   bad_number  what was typed doesn't look like a NAFDAC number
//   expired     the number matches, but the expiry date on THIS pack has passed

const FILLER = new Set(['tablet', 'tablets', 'tab', 'tabs', 'caplet', 'caplets', 'capsule', 'capsules', 'cap', 'caps',
  'syrup', 'suspension', 'drops', 'injection', 'softgel', 'softgels', 'dispersible', 'mg', 'ml', 'g', 'for', 'oral', 'the', 'and']);

export function words(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w && !FILLER.has(w) && !/^\d+$/.test(w));
}

// Small typo tolerance (e.g. a photo read "Lonarl" for "Lonart").
function close(a, b) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

// Words that mark a different VERSION of the same brand (Lonart vs Lonart-DS, Panadol vs Panadol Extra).
// Each version has its own NAFDAC number, so a DS pack with the plain Lonart number is a warning sign.
const VERSION_WORDS = new Set(['ds', 'forte', 'extra', 'plus', 'junior', 'jnr', 'xr', 'sr', 'er', 'cr', 'mr', 'la', 'dispersible',
  'max', 'kids', 'paediatric', 'pediatric', 'baby', 'infant', 'advance', 'duo', 'night', 'cold', 'retard']);
const rawWords = (text) => String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean);
const versionWords = (text) => rawWords(text).filter((w) => VERSION_WORDS.has(w));

// Version words on the pack that NAFDAC's record for this number doesn't have, e.g. ['ds'].
export function extraVersionWords(seen, registeredName) {
  const reg = new Set(rawWords(registeredName));
  return versionWords(seen).filter((w) => !reg.has(w));
}
// Version words in NAFDAC's record that the person didn't type, e.g. typed "Panadol" for "Panadol Extra".
export function missingVersionWords(seen, registeredName) {
  const typed = new Set(rawWords(seen));
  return versionWords(registeredName).filter((w) => !typed.has(w));
}

// Does the name the user saw on the pack match the registered product?
// The brand word (first real word of the registered name) must appear.
export function nameMatches(seen, registeredName) {
  const seenWords = words(seen);
  const regWords = words(registeredName);
  if (!seenWords.length || !regWords.length) return true; // nothing to compare
  const brand = regWords[0];
  return seenWords.some((w) => close(w, brand));
}

function daysUntil(isoDate, today) {
  const t = Date.parse(isoDate);
  if (Number.isNaN(t)) return null;
  return Math.floor((t - today.getTime()) / 86_400_000);
}

export function buildVerdict({ nrn, seenName = '', product, source, validNumber = true, packExpiry = null, today = new Date() }) {
  const base = { nrn, seenName, source, packExpiry, product: product ?? null, notes: [] };

  if (!validNumber) {
    return { ...base, verdict: 'bad_number',
      headline: "That doesn't look like a NAFDAC number",
      explain: 'NAFDAC numbers look like 04-8969 or A4-1680: two characters, a dash, then 4 to 6 digits. Check the pack again.' };
  }
  if (!product) {
    if (source === 'backup') {
      return { ...base, verdict: 'unknown',
        headline: "We couldn't reach NAFDAC's Greenbook right now",
        explain: 'Please try again in a minute, or search the number yourself at greenbook.nafdac.gov.ng.' };
    }
    return { ...base, verdict: 'not_found',
      headline: 'This NAFDAC number is not in the Greenbook',
      explain: "First, check you typed it exactly as it's printed on the pack. If it's right, this is a serious warning sign: real medicines in Nigeria must be registered. Don't take it until a pharmacist checks it, and report it to NAFDAC." };
  }

  const extra = seenName ? extraVersionWords(seenName, product.name) : [];
  if (seenName && nameMatches(seenName, product.name) && extra.length) {
    return { ...base, verdict: 'mismatch',
      headline: 'This number belongs to a different version of this medicine',
      explain: `NAFDAC registered ${product.nrn} to "${product.name}", but your pack says "${seenName}". Each version (like DS, Forte or Extra) has its own NAFDAC number. A pack with the wrong version's number is a warning sign. Don't take it until a pharmacist checks it.` };
  }
  if (seenName && !nameMatches(seenName, product.name)) {
    return { ...base, verdict: 'mismatch',
      headline: `This number belongs to a different medicine`,
      explain: `NAFDAC registered ${product.nrn} to "${product.name}" by ${product.company}, not "${seenName}". Fake medicines often copy a real number from another product. Don't take it until a pharmacist checks it.` };
  }

  if (seenName && missingVersionWords(seenName, product.name).length) {
    base.notes.push(`NAFDAC's record for this number is "${product.name}". Make sure your pack says exactly that, not a different version.`);
  }

  const left = daysUntil(product.registrationEnds, today);
  if (product.status && !/^active$/i.test(product.status)) {
    base.notes.push(/renewal/i.test(product.status)
      ? 'The company is renewing this registration with NAFDAC. This is usually routine paperwork.'
      : `NAFDAC lists this product's status as "${product.status}". Ask a pharmacist before using it.`);
  } else if (left !== null && left < 0) {
    base.notes.push('This registration period has ended on the record. Ask a pharmacist.');
  }

  const packLeft = packExpiry ? daysUntil(packExpiry, today) : null;
  if (packLeft !== null && packLeft < 0) {
    return { ...base, verdict: 'expired',
      headline: 'This pack has expired',
      explain: `The number matches NAFDAC's record, but the expiry date on this pack (${packExpiry.slice(0, 7)}) has passed. Expired medicine may not work. Don't take it; return it to the pharmacy.` };
  }
  if (packLeft !== null && packLeft < 31) base.notes.push('This pack expires within a month. Check you can finish it before then.');

  return { ...base, verdict: 'match',
    headline: seenName ? 'The number matches this medicine in NAFDAC\'s register' : 'This number is registered with NAFDAC',
    explain: 'That is a good sign, but a fake can copy a real number. Now check that your pack and tablets look like the official description below.' };
}

// What every result should remind people to do, whatever the verdict.
export const ALWAYS_CHECK = [
  'Check the expiry date printed on the pack.',
  'Look for a scratch panel. Scratch it and text the code to the short number printed beside it. A code that was already used is a red flag.',
  'Make sure the seal is unbroken and the batch number on the box matches the one on the blister or bottle.',
  'Buy from a licensed pharmacy where you can.',
  "If you don't get better after taking it, see a health worker and report the medicine to NAFDAC.",
];
