import { MYTHS } from '../src/content.js';
// Checks a forwarded "drug alert" message against NAFDAC's official public alerts.
//
// Where the alerts come from: nafdac.gov.ng is a WordPress site, and WordPress publishes
// its posts as open JSON. Category 29 is "Recalls and Safety Alerts" (400+ alerts).
// We fetch the newest 200 (two requests), cache them for 6 hours, and fall back to a
// saved copy if NAFDAC's site can't be reached.
//
// How matching works (no AI needed, so it can't make things up):
//   1. Pull out NAFDAC numbers and "product-looking" words from the pasted message.
//   2. Score every official alert: shared rare words count more than common ones
//      (a word like "Augmentin" is strong evidence; "tablets" is not).
//   3. Report the best matches, with the official title, date and link.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode, normaliseNrn } from './clean.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const API = 'https://nafdac.gov.ng/wp-json/wp/v2/posts?categories=29&per_page=100&_fields=id,date,link,title,excerpt';
const CACHE_MS = 6 * 60 * 60 * 1000;
let cache = null;

// Words that appear in almost every alert or message: they prove nothing on their own.
const COMMON = new Set(`public alert alerts notice no nafdac recall recalls recalled voluntary sale sales distribution
circulation circulating counterfeit counterfeits falsified fake substandard unregistered confirmed suspected illegal
nigeria nigerian market markets found batch batches tablet tablets tab caplet capsule capsules injection suspension syrup
cream drops mg ml the and for of in on with by due to from over use all this that these please share forward everyone
warns warning urgent breaking people family friends broadcast message beware dont don't stop buying buy drug drugs
medicine medicines product products brand brands manufactured agency regulatory update updated report reports risk
health who about have has are was were been being they them their there what when where which will would your you our`.split(/\s+/));

// Everyday health words that appear in many alerts (and in many hoaxes). They still add to a score,
// but a message must ALSO share something specific with an alert (a product or brand name in its
// title, or a NAFDAC number) to count as that alert. Otherwise "garlic cures malaria and typhoid"
// would match any old alert that mentions malaria or typhoid.
const GENERIC = new Set(`malaria typhoid fever fevers cure cures cured curing heal heals healing treat treats treatment
kill kills killed killing deadly death deaths dies died virus viruses disease diseases infection infections pain pains
cancer diabetes hypertension pressure blood cholera covid ebola lassa mpox herbal herbs herb mixture natural remedy
remedies water lime lemon garlic ginger salt honey doctor doctors know days hours weeks banned bans banning sell selling
sold contains contain children child babies baby pregnant women adults body immune system cough cold flu
vaccine vaccines vaccination vaccinated antibiotic antibiotics infertility poison poisoning toxic chemical chemicals
extra plus forte junior original regular strong super ultra advanced new old real true truth news fact facts
because after before also very more most some many much just only like make made makes take taking taken give gives
every other still even again today tonight tomorrow yesterday want need think said says tell told hear heard read reading
save saves lives life live living group groups girls boys mother mothers father fathers parents wife husband man woman men
nigerians country government state states hospital hospitals clinic pharmacy pharmacist pharmacists chemist nurse nurses
cause causes caused effect effects side danger dangerous serious possible stopped warned confirm confirms announced
house home school church mosque street everybody anyone someone nobody delete deleted before quickly fast immediately
shop shops store stores close closed open opened owner owners customer customers money price prices cheap
ghana india china pakistan cameroon chad niger benin togo kenya egypt africa african south north east west europe
european union united kingdom america american states france germany brazil indonesia philippines singapore
lagos abuja kano ibadan oyo kaduna enugu onitsha aba port harcourt benue anambra delta rivers ogun
mercury lead formalin asbestos steroids steroid metal metals plastic glass worms worm rat rats snake`.split(/\s+/));

// Everyday product types and very common medicines. Sharing one of these with an alert means the message is
// RELATED to it ("plastic rice" vs a recalled rice brand), not that NAFDAC issued it. To count as the same
// alert, a message must also share a specific name (a brand like Pyrantrin) or a NAFDAC number.
const PRODUCT_TYPES = new Set(`paracetamol rice drink drinks juice soda sodas milk water sugar salt oil oils noodles sausage
cube cubes seasoning sweet sweets candy chocolate biscuit biscuits bread flour beans tomato tomatoes pepper fish meat chicken
eggs egg butter peanut mayonnaise cereal cereals formula powder soap soaps toothpaste cream lotion lotions deodorant perfume
hair skin beauty bleaching whitening lightening pads pad diaper diapers condom condoms vitamin vitamins supplement supplements
energy alcohol beer wine spray needle needles syringe syringes mask masks gloves kits test strips insecticide paint sanitiser
sanitizer
ibuprofen codeine tramadol diclofenac amoxicillin ampicillin cloxacillin chloroquine metronidazole ciprofloxacin insulin oxytocin`.split(/\s+/));

export function tokens(text) {
  return decode(text)
    .toLowerCase()
    .replace(/[®™]/g, '')
    .replace(/([a-z])(\d)/g, '$1 $2') // "Postinor2" and "Postinor 2" both give "postinor"
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w.length >= 4 && !COMMON.has(w) && !/^\d+$/.test(w));
}

// Finds NAFDAC-number-shaped strings like 04-6433, A4-1680 or A11-100025.
export function findNrns(text) {
  const found = String(text ?? '').toUpperCase().match(/\b[A-Z0-9]{2,3}\s?[-–]\s?\d{4,6}\b/g) ?? [];
  return [...new Set(found.map(normaliseNrn))];
}

function tidy(post) {
  const strip = (html) => decode(String(html ?? '').replace(/<[^>]+>/g, ' ')).replace(/&hellip;|\[…\]|\[&hellip;\]/g, '…').replace(/\s+/g, ' ').trim();
  return {
    date: String(post.date ?? '').slice(0, 10),
    title: strip(post.title?.rendered ?? post.title),
    link: post.link,
    summary: strip(post.excerpt?.rendered ?? post.summary ?? '').slice(0, 400),
  };
}

function loadSaved() {
  for (const file of ['alerts-backup.json', 'alerts-sample.json']) {
    const p = path.join(here, '..', 'data', file);
    if (fs.existsSync(p)) {
      const data = JSON.parse(fs.readFileSync(p, 'utf8'));
      return { alerts: data.alerts.map(tidy), savedOn: data.savedOn, file };
    }
  }
  return { alerts: [], savedOn: null, file: null };
}

export async function fetchLiveAlerts(fetchImpl = fetch) {
  const pages = await Promise.all([1, 2].map(async (page) => {
    const res = await fetchImpl(`${API}&page=${page}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'ShineYourEye/0.2 (student health project)' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`NAFDAC answered ${res.status}`);
    return res.json();
  }));
  const alerts = pages.flat().map(tidy).filter((a) => a.title && a.link);
  if (!alerts.length) throw new Error('NAFDAC sent no alerts');
  return alerts;
}

export async function getAlerts({ fetchImpl = fetch, force = false } = {}) {
  if (!force && cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  try {
    const value = { alerts: await fetchLiveAlerts(fetchImpl), source: 'live' };
    cache = { at: Date.now(), value };
    return value;
  } catch (err) {
    const saved = loadSaved();
    const value = { alerts: saved.alerts, source: 'backup', savedOn: saved.savedOn, liveError: err.message };
    // Don't keep a visitor waiting on a down website: retry the live site after 10 minutes.
    cache = { at: Date.now() - CACHE_MS + 10 * 60 * 1000, value };
    return value;
  }
}

// Score every alert against the message. Rare shared words count more.
export function matchAlerts(message, alerts) {
  const msgTokens = new Set(tokens(message));
  const msgNrns = findNrns(message);
  const docFreq = new Map();
  const alertTokens = alerts.map((a) => {
    const set = new Set(tokens(`${a.title} ${a.summary}`));
    for (const t of set) docFreq.set(t, (docFreq.get(t) ?? 0) + 1);
    return set;
  });
  const n = alerts.length || 1;
  const scored = alerts.map((a, i) => {
    const shared = [...msgTokens].filter((t) => alertTokens[i].has(t));
    let score = shared.reduce((s, t) => s + Math.log(1 + n / docFreq.get(t)), 0);
    const nrnHit = msgNrns.find((nrn) => `${a.title} ${a.summary}`.toUpperCase().includes(nrn));
    if (nrnHit) score += 10;
    // Specific words both share that name THIS alert: in its title, and not everyday health words.
    const titleWords = new Set(tokens(a.title));
    const anchors = shared.filter((t) => titleWords.has(t) && !GENERIC.has(t));
    const names = anchors.filter((t) => !PRODUCT_TYPES.has(t)); // brand or medicine names, not "rice" or "drink"
    return { ...a, score: +score.toFixed(2), shared, anchors, names, nrnHit: nrnHit ?? null };
  });
  return scored.filter((a) => a.score > 0).sort((a, b) => b.score - a.score || b.date.localeCompare(a.date));
}

// Signs that a forwarded message may be a hoax, whatever it says.
export function hoaxSigns(message) {
  const m = String(message ?? '');
  const signs = [];
  if (/(forward|share|send).{0,40}(everyone|all|groups?|contacts|people you love)/i.test(m) || /broadcast/i.test(m))
    signs.push('It pushes you to forward it to everyone. Real NAFDAC alerts ask you to report, not to spread panic.');
  if ((m.match(/!/g) ?? []).length >= 4 || /[A-Z]{6,}(\s+[A-Z]{3,}){3,}/.test(m))
    signs.push('It uses lots of capital letters or exclamation marks to scare you.');
  if (/(dies?|death|killed|kills).{0,30}(instantly|immediately|within (minutes|hours))/i.test(m))
    signs.push("It claims instant deaths. NAFDAC alerts are calm and specific (product, batch, what to do).");
  if (!/(batch|lot|nafdac\s*(reg|no|number)|\d{2,3}-\d{4})/i.test(m))
    signs.push("It doesn't name a batch number or NAFDAC number. Real alerts usually say exactly which packs are affected.");
  return signs;
}

const DAY = 86_400_000;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const niceDate = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return y && m && d ? `${d} ${MONTH_NAMES[m - 1]} ${y}` : iso; };

// Well-known health myths that get forwarded. A message repeats one when it has a word from EVERY group.
// Matched on whole words, so short words never hit inside longer ones.
const MYTH_SIGNS = {
  'salt-water': [['salt', 'saltwater'], ['water', 'saltwater'], ['malaria', 'typhoid', 'fever', 'virus', 'covid', 'cure', 'cures', 'kill', 'kills', 'treat', 'treats']],
  'herbal-cure': [['garlic', 'ginger', 'lime', 'lemon', 'herbal', 'herbs', 'agbo', 'bitter', 'leaf', 'leaves', 'honey', 'onion', 'mixture', 'concoction'],
    ['cure', 'cures', 'cured', 'heal', 'heals', 'kills', 'kill', 'flush', 'flushes', 'remove', 'removes', 'treat', 'treats']],
  'antibiotics-flu': [['antibiotic', 'antibiotics', 'amoxicillin', 'ampiclox', 'augmentin', 'septrin', 'flagyl'], ['flu', 'cold', 'colds', 'catarrh', 'cough', 'virus']],
  'stop-antibiotics': [['antibiotic', 'antibiotics', 'amoxicillin', 'ampiclox', 'augmentin'], ['stop', 'stopping'], ['better', 'fine', 'well', 'feel']],
  'vaccines': [['vaccine', 'vaccines', 'vaccination', 'vaccinated', 'immunisation', 'immunization', 'jab'],
    ['infertility', 'infertile', 'sterile', 'sterility', 'barren', 'chip', 'microchip', 'autism', 'poison', 'kills']],
  'every-fever': [['fever', 'fevers'], ['malaria'], ['every', 'all', 'always', 'any']],
};
const words = (text) => new Set(String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean));

// Which known myth (if any) does this message repeat?
export function findMyth(message) {
  const w = words(message);
  for (const [id, groups] of Object.entries(MYTH_SIGNS)) {
    if (groups.every((g) => g.some((x) => w.has(x)))) return MYTHS.find((m) => m.id === id) ?? null;
  }
  return null;
}

export function buildAlertVerdict(message, { alerts, source, savedOn }, today = new Date()) {
  // Only alerts that share a NAFDAC number or a specific name with the message can count.
  const matches = matchAlerts(message, alerts).filter((a) => a.nrnHit || a.anchors.length);
  const best = matches[0];
  // The bar scales with how many alerts we have (fewer alerts = lower scores), so the small saved copy works too.
  const bar = Math.min(3, Math.log(1 + alerts.length / 2));
  const strong = best && (best.nrnHit || (best.score >= bar && best.names.length > 0));
  const signs = hoaxSigns(message);
  const base = { source, savedOn: savedOn ?? null, hoaxSigns: signs, matches: matches.slice(0, 3), checkedCount: alerts.length };

  if (!alerts.length) {
    return { ...base, verdict: 'unknown', headline: "We couldn't reach NAFDAC's alerts right now",
      explain: 'Please try again in a minute, or check nafdac.gov.ng/category/recalls-and-alerts yourself.' };
  }
  // A known myth beats a match on names alone ("the new vaccine causes infertility" is a myth, even though
  // NAFDAC once warned about a fake anthrax vaccine). Only a shared NAFDAC number beats a myth.
  const myth = findMyth(message);
  if (strong && (best.nrnHit || !myth)) {
    const ageDays = Math.floor((today - Date.parse(best.date)) / DAY);
    const old = ageDays > 365;
    return { ...base, verdict: old ? 'old' : 'official',
      headline: old ? 'This is a real NAFDAC alert, but it is old' : 'NAFDAC really issued this alert',
      explain: old
        ? `NAFDAC published it on ${niceDate(best.date)}. The affected batches may no longer be on sale. Read the official notice before acting, and check the batch number on your pack.`
        : `NAFDAC published it on ${niceDate(best.date)}. Read the official notice, check whether the batch on your pack is listed, and stop using an affected product.`,
      reply: replyText(old ? 'old' : 'official', best) };
  }
  // Not a real alert, but repeats a well-known health myth: say so, with the fact.
  if (myth) {
    return { ...base, verdict: 'myth', myth: { id: myth.id, myth: myth.myth, fact: myth.fact, source: myth.source },
      headline: 'This repeats a known health myth',
      explain: "No official NAFDAC alert says this. See the fact below, and please don't forward it.",
      reply: replyText('myth', null, myth) };
  }
  if (best && best.score >= 2) {
    return { ...base, verdict: 'related', headline: 'We found related NAFDAC alerts, but not an exact match',
      explain: 'Compare the product name and batch number carefully with the official notices below before you believe or forward the message.',
      reply: replyText('related', best) };
  }
  return { ...base, verdict: 'not_found',
    headline: signs.length >= 2 ? 'No official NAFDAC alert, and this looks like a hoax' : 'No official NAFDAC alert matches this message',
    explain: `We checked ${alerts.length} official NAFDAC alerts and none match. That doesn't prove it's false, but don't forward it until it's confirmed on nafdac.gov.ng.`,
    reply: replyText('not_found') };
}

const ALERTS_PAGE = 'https://nafdac.gov.ng/category/recalls-and-alerts/';

export function replyText(verdict, alert, myth) {
  if (verdict === 'myth') return `I checked: this is a common health myth. ${myth.fact} NAFDAC has no alert saying this, so let's not forward it. (Checked with ShineYourEye)`;
  if (verdict === 'official') return `I checked: this is a real NAFDAC alert (${niceDate(alert.date)}). Here's the official notice: ${alert.link} Please check the batch number on your pack before using it. (Checked with ShineYourEye)`;
  if (verdict === 'old') return `I checked: NAFDAC did issue this alert, but on ${niceDate(alert.date)}, so it's old news. Official notice: ${alert.link} (Checked with ShineYourEye)`;
  if (verdict === 'related') return `I checked NAFDAC's official alerts. There's a related one, but not an exact match: ${alert.link} Let's confirm the details before forwarding. (Checked with ShineYourEye)`;
  return `I checked NAFDAC's official alerts and couldn't find this one. Let's not forward it until it's confirmed here: ${ALERTS_PAGE} (Checked with ShineYourEye)`;
}

// Used by the medicine check: has NAFDAC named this number in an alert?
export function alertsMentioningNrn(nrn, alerts) {
  const n = normaliseNrn(nrn);
  return alerts.filter((a) => `${a.title} ${a.summary}`.toUpperCase().includes(n));
}
