// Turns a raw NAFDAC Greenbook record into a tidy one the app can show.
// The Greenbook's text has small quirks we clean up here:
//   - names end with markers like "**", "##" or "_" (and sometimes a staff note in brackets)
//   - text uses HTML codes such as &#039; for an apostrophe
//   - some descriptions have an internal spreadsheet row pasted after a blank line
//     (with tabs, phone numbers and emails). We keep only the part a buyer needs.

const ENTITIES = { '&amp;': '&', '&quot;': '"', '&#039;': "'", '&apos;': "'", '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' };

export function decode(text) {
  return String(text ?? '').replace(/&(amp|quot|#039|apos|lt|gt|nbsp);/g, (m) => ENTITIES[m]);
}

export function cleanName(name) {
  return decode(name)
    .replace(/\s*\((check|strength)[^)]*\)\s*$/i, '') // staff notes like "(check description)"
    .replace(/[*#_]+\s*$/g, '')                       // trailing markers
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanDescription(text) {
  const firstBlock = decode(text).split(/\r?\n\s*\r?\n/)[0]; // stop at the first blank line
  return firstBlock
    .split(/\r?\n/)
    .filter((line) => !line.includes('\t') && !/@|\d{7,}/.test(line)) // drop pasted rows, emails, phone numbers
    .map((line) => line.replace(/''/g, '"').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(' — ');
}

// "a4 – 1680" → "A4-1680". Also fixes the letter O read where a digit should be.
export function normaliseNrn(raw) {
  let s = String(raw ?? '').toUpperCase().replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, '');
  s = s.replace(/^NAFDAC(REG(ISTRATION)?)?(NO|NUMBER)?[.:]?/, '');
  const m = s.match(/^([A-Z0-9]{2})-?([0-9O]{4,6})$/);
  if (!m) return s;
  return `${m[1].replace(/O/g, '0')}-${m[2].replace(/O/g, '0')}`;
}

export function looksLikeNrn(s) {
  return /^[A-Z0-9]{2}-\d{4,6}$/.test(normaliseNrn(s));
}

export function cleanRecord(r) {
  return {
    name: cleanName(r.name ?? r.product_name),
    nrn: normaliseNrn(r.nrn ?? r.NAFDAC),
    ingredient: decode(r.ingredient ?? r.ingredient?.ingredient_name ?? ''),
    strength: decode(r.strength ?? ''),
    form: decode(r.form ?? ''),
    company: decode(r.applicant ?? r.company ?? ''),
    status: decode(r.status ?? ''),
    approvedOn: r.approval_date ?? r.approvedOn ?? '',
    registrationEnds: r.expiry_date ?? r.registrationEnds ?? '',
    looksLike: cleanDescription(r.description ?? r.product_description ?? r.looksLike ?? ''),
    packSize: decode(r.pack_size ?? r.packSize ?? ''),
    link: r.detail ?? r.link ?? '',
  };
}

// The Greenbook's own JSON nests some fields; flatten them first.
export function fromGreenbookRow(d) {
  return cleanRecord({
    name: d.product_name,
    nrn: d.NAFDAC,
    ingredient: d.ingredient?.ingredient_name,
    strength: d.strength,
    form: d.form?.name,
    applicant: d.applicant?.name,
    status: d.status,
    approval_date: d.approval_date,
    expiry_date: d.expiry_date,
    description: d.product_description,
    pack_size: d.pack_size,
    detail: d.product_id ? `https://greenbook.nafdac.gov.ng/products/details/${d.product_id}` : '',
  });
}
