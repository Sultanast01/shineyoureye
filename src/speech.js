// Read-aloud using the voice that is already built into the phone or browser.
// Free, no API key, and nothing leaves the device.

export function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

// Phones load their voices a moment after the page opens, so ask again when they arrive.
let voices = [];
if (canSpeak()) {
  const load = () => { voices = window.speechSynthesis.getVoices(); };
  load();
  window.speechSynthesis.addEventListener?.('voiceschanged', load);
}

// Find the first voice whose language starts with one of these codes, e.g. ['en-ng', 'en-gb', 'en'].
export function findVoice(codes) {
  for (const code of codes) {
    const v = voices.find((x) => x.lang && x.lang.toLowerCase().replace('_', '-').startsWith(code));
    if (v) return v;
  }
  return null;
}

// Which voices to try for each language choice in the app.
// Pidgin is written with English spelling, so a Nigerian (or British) English voice reads it well.
export const VOICE_CODES = {
  en: ['en-ng', 'en-gb', 'en'],
  pcm: ['en-ng', 'en-gb', 'en'],
  yo: ['yo'],
};

// The recording that is playing now, if any (see playClips).
let current = null;

export function stopSpeaking() {
  if (current) { current.onended = null; current.onerror = null; current.pause(); current = null; }
  if (canSpeak()) window.speechSynthesis.cancel();
}

// Play recorded lines one after another (public/audio/<id>.mp3), in the app's own voice.
// If a recording can't load (offline, missing file), fall back to the phone's voice with fallbackText,
// so the button never just stays silent.
export function playClips(ids, fallbackText, onEnd, lang = 'en') {
  stopSpeaking();
  let i = 0;
  const fail = () => {
    current = null;
    if (!speak(fallbackText, lang, onEnd)) onEnd?.();
  };
  const next = () => {
    if (i >= ids.length) { current = null; onEnd?.(); return; }
    const a = new Audio(lang === 'en' ? `/audio/${ids[i++]}.mp3` : `/audio/${lang}/${ids[i++]}.mp3`);
    current = a;
    a.onended = next;
    a.onerror = fail;
    a.play().catch(fail);
  };
  next();
  return true;
}

// Speak text. Returns false (and says nothing) when there is no suitable voice,
// so the app can explain instead of reading Yorùbá badly with an English accent.
export function speak(text, lang, onEnd) {
  if (!canSpeak() || !text) return false;
  const voice = findVoice(VOICE_CODES[lang] ?? VOICE_CODES.en);
  if (!voice && lang === 'yo') return false;
  stopSpeaking();
  const u = new SpeechSynthesisUtterance(text);
  if (voice) u.voice = voice;
  u.lang = voice ? voice.lang : 'en-GB';
  u.rate = 0.92;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
  return true;
}
