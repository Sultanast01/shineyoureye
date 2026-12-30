// Words the app shows and reads aloud.
// IMPORTANT: these are health texts. Check each one against the medicine leaflet or the
// named source (WHO / NAFDAC) before the demo, and fix anything that isn't exactly right.

// "In plain words" cards. Matched on the active ingredient from NAFDAC's record,
// so one entry covers every brand (Lonart, Coartem and Amatem are all artemether + lumefantrine).
export const PLAIN = [
  {
    id: 'malaria',
    ingredients: ['artemether', 'lumefantrine'],
    en: 'This is a malaria medicine. It is 6 doses over 3 days: one now, one after 8 hours, then morning and evening for 2 days. Take it with food or milk. Finish all 6 doses, even if you feel better.',
    pcm: 'Dis one na malaria medicine. Take am 6 times inside 3 days: one now, another one after 8 hours, then morning and night for 2 days. Take am with food or milk. Finish all 6, even if body don better.',
    yo: 'Oògùn ibà ni èyí. Lò ó nígbà mẹ́fà láàárín ọjọ́ mẹ́ta: ẹ̀ẹ̀kan báyìí, ẹ̀ẹ̀kan lẹ́yìn wákàtí mẹ́jọ, lẹ́yìn náà ní òwúrọ̀ àti alẹ́ fún ọjọ́ méjì. Lò ó pẹ̀lú oúnjẹ tàbí mílíìkì. Parí gbogbo rẹ̀, kódà tí ara rẹ bá ti yá.',
  },
  {
    id: 'paracetamol',
    ingredients: ['paracetamol'],
    en: "This is for pain and fever. Never take more than the leaflet says in one day, and don't take it together with other medicines that also contain paracetamol.",
    pcm: 'Dis one na for pain and fever. No take pass wetin di paper inside talk for one day, and no mix am with other medicine wey get paracetamol.',
  },
  {
    id: 'antibiotic',
    ingredients: ['amoxicillin', 'ampicillin', 'cloxacillin', 'ciprofloxacin', 'clavulan'],
    en: "This is an antibiotic. It treats some infections caused by bacteria, not colds or flu. Take it exactly as your doctor or pharmacist said, and finish the course.",
    pcm: 'Dis one na antibiotic. E dey treat some infection wey bacteria cause, no be cold or flu. Take am exactly as doctor or pharmacist talk, and finish am.',
  },
  {
    id: 'amlodipine',
    ingredients: ['amlodipine'],
    en: "This is for high blood pressure. Take it every day as your doctor said, even when you feel fine. Don't stop taking it without asking your doctor.",
    pcm: 'Dis one na for high blood pressure. Take am every day as doctor talk, even when body dey fine. No stop am unless doctor talk say make you stop.',
  },
  {
    id: 'metformin',
    ingredients: ['metformin'],
    en: "This is for type 2 diabetes. Take it with a meal, as your doctor said, and keep taking it even when you feel fine. Don't stop without asking your doctor.",
    pcm: 'Dis one na for sugar (type 2 diabetes). Take am with food as doctor talk, and continue even when body dey fine. No stop am unless doctor talk.',
  },
  {
    id: 'diclofenac',
    ingredients: ['diclofenac'],
    en: 'This is a painkiller for pain and swelling. Take it with food. Ask a pharmacist first if you have stomach ulcers or kidney problems, or if you are pregnant.',
    pcm: 'Dis one na pain medicine for pain and swelling. Take am with food. Ask pharmacist first if you get ulcer or kidney problem, or if you dey pregnant.',
  },
];

// A combination pill (e.g. diclofenac + paracetamol) gets the texts for each ingredient joined,
// so no warning is lost. A language is only offered if every part has it.
export function plainFor(product) {
  const text = `${product?.ingredient ?? ''} ${product?.name ?? ''}`.toLowerCase();
  if (!text.trim()) return null;
  const found = PLAIN.filter((p) => p.ingredients.some((i) => text.includes(i)));
  if (found.length === 0) return null;
  if (found.length === 1) return { ...found[0], ids: [found[0].id] };
  const join = (lang) => (found.every((p) => p[lang]) ? found.map((p) => p[lang]).join(' ') : undefined);
  return { en: join('en'), pcm: join('pcm'), yo: join('yo'), ids: found.map((p) => p.id) };
}

// Short spoken summaries of each result. English is recorded with the app's voice (see scripts/make-voice.py).
export const VERDICT_EN = {
  match: "The number matches this medicine in NAFDAC's register. That's a good sign, but a fake can copy a real number, so check that your tablets look like the real ones described on screen.",
  mismatch: "Careful. This NAFDAC number belongs to a different medicine. Don't take it. Show it to a pharmacist.",
  not_found: "This NAFDAC number is not in NAFDAC's register. Don't take it. Show it to a pharmacist.",
  flagged: 'Danger. NAFDAC has warned that this number is fake. Do not take this medicine. Call NAFDAC.',
  expired: "This medicine has expired. Don't take it.",
  unknown: "We couldn't reach NAFDAC right now. Please try again in a little while.",
  bad_number: "That doesn't look like a NAFDAC number. Please check the pack again.",
};

// Pidgin summaries (read by the phone's voice).
export const VERDICT_PCM = {
  match: 'Dis NAFDAC number na correct one for dis medicine. But fake fit copy real number, so check say di tablet resemble di real one.',
  mismatch: 'Wahala! Dis NAFDAC number no belong to dis medicine. No take am. Show am to pharmacist.',
  not_found: 'Dis NAFDAC number no dey NAFDAC register. No take am. Show am to pharmacist.',
  flagged: 'Danger! NAFDAC don warn say dis number na fake. No take am at all. Call NAFDAC.',
  expired: 'Dis medicine don expire. No take am.',
  unknown: 'We no fit reach NAFDAC now. Try again small time.',
  bad_number: 'Dis one no look like NAFDAC number. Check di pack again.',
};

// Yorùbá verdict lines. DRAFT: a Yorùbá speaker must check these before they're recorded.
export const VERDICT_YO = {
  match: 'Nọ́mbà NAFDAC yìí bá oògùn yìí mu. Ṣùgbọ́n àwọn ayédèrú lè da nọ́mbà gidi kọ, nítorí náà wò ó pé àwọn oògùn inú páálí rẹ jọ ti gidi.',
  flagged: 'Ẹ ṣọ́ra! NAFDAC ti kìlọ̀ pé ayédèrú ni nọ́mbà yìí. Má ṣe lò ó rárá. Pe NAFDAC.',
  mismatch: 'Ẹ ṣọ́ra! Nọ́mbà NAFDAC yìí kì í ṣe ti oògùn yìí. Má ṣe lò ó. Fi han apòògùn.',
  not_found: 'Nọ́mbà yìí kò sí nínú ìwé àkọsílẹ̀ NAFDAC. Má ṣe lò ó. Fi han apòògùn.',
  expired: 'Oògùn yìí ti kọjá ọjọ́ ìparí rẹ̀. Má ṣe lò ó.',
  unknown: 'A kò rí NAFDAC dé báyìí. Jọ̀ọ́, gbìyànjú lẹ́ẹ̀kan sí i ní ìṣẹ́jú díẹ̀.',
  bad_number: 'Èyí kò jọ nọ́mbà NAFDAC. Nọ́mbà NAFDAC máa ń rí báyìí: 04-8969 tàbí A4-1680. Ó ní lẹ́tà tàbí nọ́mbà méjì, àmì dáàṣì, lẹ́yìn náà nọ́mbà mẹ́rin sí mẹ́fà. Wo páálí náà lẹ́ẹ̀kan sí i.',
};

// Lines that someone has recorded in Pidgin or Yorùbá (files in public/audio/<lang>/<id>.mp3).
// Add an id here when its recording is added. Lines not listed are read by the phone's voice, if it has one.
export const RECORDED = { pcm: [], yo: ['verdict-match', 'verdict-flagged', 'verdict-mismatch', 'verdict-not_found', 'plain-malaria'] };

// Learn tab: myths people forward, and the facts.
export const MYTHS = [
  { id: 'salt-water', topic: 'malaria', myth: 'Drinking hot water and salt cures malaria.', fact: 'It does not. Get tested, then take a proper malaria medicine like an ACT.', source: 'WHO' },
  { id: 'every-fever', topic: 'malaria', myth: 'Every fever is malaria.', fact: 'Fever has many causes. Test first so you take the right treatment.', source: 'WHO' },
  { id: 'herbal-cure', topic: 'herbal', myth: 'One herbal mixture cures typhoid, diabetes and more.', fact: 'No single product cures many unrelated diseases. That claim is a warning sign.', source: 'NAFDAC' },
  { id: 'stop-antibiotics', topic: 'antibiotics', myth: 'Stop antibiotics once you feel better.', fact: 'Take them exactly as prescribed. Stopping early can bring the infection back.', source: 'WHO' },
  { id: 'antibiotics-flu', topic: 'antibiotics', myth: 'Antibiotics cure colds and flu.', fact: 'Colds and flu are caused by viruses. Antibiotics only work on bacteria.', source: 'WHO' },
  { id: 'vaccines', topic: 'vaccines', myth: 'Routine vaccines cause infertility.', fact: 'There is no evidence of this. Vaccines are tested for safety before use.', source: 'WHO' },
  { id: 'nafdac-number', topic: 'fakes', myth: 'If a pack has a NAFDAC number, the medicine is real.', fact: 'Fakers copy real numbers. Check the number belongs to that exact medicine.', source: 'NAFDAC' },
];

export const TOPICS = [
  ['all', 'All'], ['malaria', 'Malaria'], ['fakes', 'Fake drugs'], ['herbal', 'Herbal'], ['antibiotics', 'Antibiotics'], ['vaccines', 'Vaccines'],
];

// "Myth or fact?" — one question a day, picked by the date.
export const QUIZ = [
  { id: 'quiz-nafdac', q: 'If a medicine has a NAFDAC number, it must be real.', answer: 'myth', why: "Fakers copy real numbers onto fake packs. Check the number belongs to that exact medicine. That's what ShineYourEye does." },
  { id: 'quiz-test', q: 'You should test for malaria before taking malaria medicine.', answer: 'fact', why: 'Many things cause fever. A test tells you whether malaria medicine will actually help.' },
  { id: 'quiz-flu', q: 'Antibiotics cure colds and flu.', answer: 'myth', why: 'Colds and flu are viruses. Antibiotics only work on bacteria, and taking them when not needed helps germs resist them.' },
];

// Every line the app can play as a recording, by id. scripts/make-voice.py records these into public/audio.
export function voiceLines() {
  const lines = {};
  for (const [v, text] of Object.entries(VERDICT_EN)) lines[`verdict-${v}`] = text;
  for (const p of PLAIN) lines[`plain-${p.id}`] = p.en;
  for (const m of MYTHS) lines[`myth-${m.id}`] = `Myth: ${m.myth} Fact: ${m.fact}`;
  for (const q of QUIZ) {
    lines[`${q.id}-q`] = `Myth or fact? ${q.q}`;
    lines[`${q.id}-a`] = `It's a ${q.answer}. ${q.why}`;
  }
  return lines;
}

// Real medicines anyone (or a judge) can test with. All are in NAFDAC's Greenbook and in the
// app's saved backup (data/backup.json), so they work even when the NAFDAC site is down.
// Any registered medicine can be checked: these are just quick ones to try.
export const TEST_MEDICINES = [
  { name: 'Lonart Tablets', nrn: '04-8969', use: 'Malaria' },
  { name: 'Amlong 10', nrn: 'A4-0445', use: 'High blood pressure' },
  { name: 'Glucophage XR 1000 mg Tablet', nrn: 'B4-8203', use: 'Type 2 diabetes' },
  { name: 'Panadol Extra Caplet', nrn: '04-0005', use: 'Pain and fever' },
  { name: 'Coartem 20/120 Tablets', nrn: '04-3275', use: 'Malaria' },
  { name: 'Amatem Forte Tablets', nrn: 'A4-3489', use: 'Malaria' },
  { name: 'Emzor Paracetamol Tablet', nrn: '04-0411', use: 'Pain and fever' },
  { name: 'Emzor Paracetamol Syrup', nrn: '04-0289', use: 'Pain and fever, for children' },
  { name: 'Augmentin 625 mg', nrn: '04-1928', use: 'Antibiotic' },
  { name: 'Vamoxil Capsules', nrn: 'A4-9408', use: 'Antibiotic' },
  { name: 'Ciprotab 500 Soflets', nrn: '04-0723', use: 'Antibiotic' },
  { name: 'Lofnac 100 Tablets', nrn: '04-7290', use: 'Pain and swelling' },
];

// Two tricky cases that show what fakes look like.
export const TRICK_TESTS = [
  { label: 'Real number, wrong drug', nrn: '04-8969', name: 'Coartem', tone: 'warn' },
  { label: 'Fake number from a NAFDAC alert', nrn: '04-6433', name: 'Projeanil', tone: 'bad' },
];
